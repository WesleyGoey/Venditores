<?php

namespace App\Services\Gemini;

use App\Exceptions\GeminiException;
use Illuminate\Contracts\Cache\Lock;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Throwable;

class GeminiClient
{
    /**
     * HTTP statuses that are worth retrying.
     *
     * @var list<int>
     */
    private const RETRYABLE_STATUSES = [429, 500, 503];

    /**
     * Send a prompt to Gemini and decode its structured JSON output.
     *
     * @param  list<array<string, mixed>>  $parts
     * @param  array<string, mixed>  $responseSchema
     * @param  string|null  $model  Defaults to the main model. Pass the lite model for tasks that only read text.
     * @return array<string, mixed>
     *
     * @throws GeminiException
     */
    public function generateJson(array $parts, array $responseSchema, ?string $systemInstruction = null, ?string $model = null): array
    {
        $apiKey = config('services.gemini.key');

        if (blank($apiKey)) {
            throw GeminiException::missingApiKey();
        }

        // A long Gemini answer (a proposal takes about 40s) must hit our own HTTP timeout, not PHP's 30s limit, which ends the request with a fatal error.
        set_time_limit((int) config('services.gemini.timeout') + 15);

        $payload = [
            'contents' => [
                ['role' => 'user', 'parts' => $parts],
            ],
            'generationConfig' => [
                'responseMimeType' => 'application/json',
                'responseJsonSchema' => $responseSchema,
            ],
        ];

        if ($systemInstruction !== null) {
            $payload['systemInstruction'] = ['parts' => [['text' => $systemInstruction]]];
        }

        $slot = $this->claimSlot();

        $model ??= config('services.gemini.model');
        $liteModel = config('services.gemini.lite_model');

        try {
            try {
                $response = $this->send($apiKey, $model, $payload);
            } catch (RequestException $exception) {
                if ($exception->response->status() !== 503 || $model === $liteModel) {
                    throw $exception;
                }

                // The main model is overloaded. The lite model has its own capacity and reads PDFs too.
                $response = $this->send($apiKey, $liteModel, $payload);
            }
        } catch (RequestException $exception) {
            throw GeminiException::requestFailed($exception->response->status(), $exception);
        } catch (ConnectionException $exception) {
            throw GeminiException::unreachable($exception);
        } finally {
            $slot->release();
        }

        $text = collect($response->json('candidates.0.content.parts', []))
            ->pluck('text')
            ->filter()
            ->implode('');

        if ($text === '') {
            throw GeminiException::emptyResponse();
        }

        $decoded = json_decode($text, true);

        if (! is_array($decoded)) {
            throw GeminiException::invalidJson();
        }

        return $decoded;
    }

    /**
     * A Gemini call keeps one PHP worker busy for up to a minute. Only a few may run at once on the whole server,
     * so a crowd of analyses cannot leave the pages without a worker.
     *
     * shortcut: the slots are cache locks, so a crashed request holds its slot until the lock expires.
     * Upgrade to a queued job if the server often turns users away.
     *
     * @throws GeminiException
     */
    private function claimSlot(): Lock
    {
        for ($slot = 1; $slot <= (int) config('services.gemini.max_concurrent'); $slot++) {
            $lock = Cache::lock("gemini-slot-{$slot}", (int) config('services.gemini.timeout') * 3 + 30);

            if ($lock->get()) {
                return $lock;
            }
        }

        throw GeminiException::busy();
    }

    /**
     * @param  array<string, mixed>  $payload
     *
     * @throws RequestException|ConnectionException
     */
    private function send(string $apiKey, string $model, array $payload): Response
    {
        return Http::withHeaders(['x-goog-api-key' => $apiKey])
            ->acceptJson()
            ->connectTimeout(10)
            ->timeout(config('services.gemini.timeout'))
            ->retry([2000, 5000], 0, fn (Throwable $exception): bool => $this->shouldRetry($exception))
            ->post($this->endpoint($model), $payload)
            ->throw();
    }

    private function endpoint(string $model): string
    {
        return sprintf(
            '%s/models/%s:generateContent',
            rtrim(config('services.gemini.base_url'), '/'),
            $model,
        );
    }

    private function shouldRetry(Throwable $exception): bool
    {
        if ($exception instanceof ConnectionException) {
            return true;
        }

        return $exception instanceof RequestException
            && in_array($exception->response->status(), self::RETRYABLE_STATUSES, true);
    }
}
