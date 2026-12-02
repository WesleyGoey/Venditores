<?php

namespace App\Services;

use Illuminate\Auth\EloquentUserProvider;
use Illuminate\Contracts\Auth\Authenticatable;
use Illuminate\Contracts\Hashing\Hasher;

/**
 * Finds users in the local table but checks their password against Supabase Auth.
 * Used by login, password confirmation and every "current password" check.
 */
class SupabaseUserProvider extends EloquentUserProvider
{
    public function __construct(Hasher $hasher, string $model, private SupabaseAuth $supabase)
    {
        parent::__construct($hasher, $model);
    }

    /**
     * @param  array<string, mixed>  $credentials
     */
    public function validateCredentials(Authenticatable $user, #[\SensitiveParameter] array $credentials): bool
    {
        $account = $this->supabase->signIn($user->email, (string) ($credentials['password'] ?? ''));

        if ($account === null) {
            return false;
        }

        $accountId = $account['id'] ?? null;

        // An unconfirmed answer carries no id. For a row that is already verified it can only be another,
        // newly created Supabase account with the same email, so it must not sign in as that row.
        if ($accountId === null && $user->hasVerifiedEmail()) {
            return false;
        }

        // A row linked to one Supabase account is not opened by a different account with the same email.
        // A row that was never linked (null) is linked by its first login.
        if ($accountId !== null && $user->supabase_id !== null && $accountId !== $user->supabase_id) {
            return false;
        }

        $user->forceFill(array_filter([
            'supabase_id' => $account['id'] ?? null,
            'email_verified_at' => $account['email_confirmed_at'] ?? null,
        ]))->save();

        return true;
    }

    /**
     * The local password hash is never checked, so there is nothing to rehash.
     *
     * @param  array<string, mixed>  $credentials
     */
    public function rehashPasswordIfRequired(Authenticatable $user, #[\SensitiveParameter] array $credentials, bool $force = false): void {}
}
