<?php

namespace App\Services\Gemini;

use App\Exceptions\GeminiException;
use App\Http\Requests\StoreEventRequest;
use App\Support\VendorCategories;
use Illuminate\Support\Str;

/**
 * Reads a vendor's menu or price list (PDF or photo) into menus the vendor can check and save,
 * so a vendor does not have to type every item.
 */
class MenuExtractor
{
    public const MAX_MENUS = 50;

    public function __construct(private GeminiClient $gemini) {}

    /**
     * Only items with a usable name are returned, already cleaned up.
     *
     * @return list<array{name: string, category: string, description: string|null, price_estimate: int|null, unit: string|null}>
     *
     * @throws GeminiException
     */
    public function extract(string $bytes, string $mimeType): array
    {
        $result = $this->gemini->generateJson(
            parts: [
                ['inlineData' => ['mimeType' => $mimeType, 'data' => base64_encode($bytes)]],
                ['text' => $this->prompt()],
            ],
            responseSchema: $this->schema(),
            systemInstruction: 'You read vendor menus and price lists and copy the items exactly as written. Never invent items or prices.',
        );

        return $this->menus($result);
    }

    /**
     * The items of a Gemini answer that are valid menus.
     *
     * @param  array<string, mixed>  $result
     * @return list<array{name: string, category: string, description: string|null, price_estimate: int|null, unit: string|null}>
     */
    public function menus(array $result): array
    {
        return collect($result['menus'] ?? [])
            ->filter(fn (mixed $item): bool => is_array($item) && $this->text($item['name'] ?? null, 255) !== null)
            ->map(function (array $item): array {
                $price = $this->price($item['price'] ?? null);
                $unit = $this->text($item['unit'] ?? null, 50);

                return [
                    'name' => $this->text($item['name'], 255),
                    'category' => in_array($item['category'] ?? null, VendorCategories::all(), true) ? $item['category'] : 'Other',
                    'description' => $this->text($item['description'] ?? null, 2000),
                    'price_estimate' => $price,
                    // A price is per unit, so it always needs one.
                    'unit' => $price !== null ? ($unit ?? 'item') : $unit,
                ];
            })
            ->take(self::MAX_MENUS)
            ->values()
            ->all();
    }

    public function prompt(): string
    {
        $categories = implode(', ', VendorCategories::all());

        return <<<PROMPT
        List every item or package this vendor sells, from the attached menu or price list.

        - name: the item or package name as written.
        - category: the closest one of: {$categories}.
        - description: what is included, 1 sentence, or null.
        - price: the price per unit in Rupiah as a whole number (no dots, commas or "Rp"). Null if no price is written.
        - unit: what the price is for, short, such as box, pax, hour, day, package. Null if not clear.

        Write in the same language as the menu.
        PROMPT;
    }

    /**
     * @return array<string, mixed>
     */
    public function schema(): array
    {
        return [
            'type' => 'object',
            'properties' => [
                'menus' => [
                    'type' => 'array',
                    'items' => [
                        'type' => 'object',
                        'properties' => [
                            'name' => ['type' => 'string'],
                            'category' => ['type' => 'string', 'enum' => VendorCategories::all()],
                            'description' => ['type' => ['string', 'null']],
                            'price' => ['type' => ['integer', 'null']],
                            'unit' => ['type' => ['string', 'null']],
                        ],
                        'required' => ['name', 'category', 'description', 'price', 'unit'],
                    ],
                ],
            ],
            'required' => ['menus'],
        ];
    }

    private function text(mixed $value, int $max): ?string
    {
        if (! is_string($value) || trim($value) === '') {
            return null;
        }

        return Str::limit(trim($value), $max, '');
    }

    private function price(mixed $value): ?int
    {
        if (! is_numeric($value) || $value < 0 || $value > StoreEventRequest::MAX_BUDGET) {
            return null;
        }

        return (int) round((float) $value);
    }
}
