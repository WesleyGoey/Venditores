<?php

use App\Exceptions\GeminiException;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\RedirectAdmin;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {
        $middleware->alias(['not-admin' => RedirectAdmin::class]);

        $middleware->web(append: [
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions) {
        $exceptions->render(function (GeminiException $exception, Request $request) {
            if ($request->expectsJson()) {
                return response()->json(['message' => $exception->getMessage()], 502);
            }

            return back()->with('error', $exception->getMessage());
        });

        // Inertia shows a response that is not a page inside a bare overlay. A page that is gone (a deleted event
        // opened from an old tab, a stale link) gets a redirect with a message instead.
        $exceptions->respond(function (Response $response, Throwable $exception, Request $request) {
            if ($response->getStatusCode() !== 404 || ! $request->header('X-Inertia') || ! $request->user()) {
                return $response;
            }

            $home = $request->user()->is_admin || $request->user()->is_vendor ? 'vendors.index' : 'events.index';

            return to_route($home)->with('error', 'That page no longer exists.')->setStatusCode(303);
        });
    })->create();
