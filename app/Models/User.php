<?php

namespace App\Models;

use App\Enums\VendorStatus;
use App\Services\SupabaseAuth;
use Database\Factories\UserFactory;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class User extends Authenticatable implements MustVerifyEmail
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'company_name',
        'vendor_contact',
        'vendor_website',
        'email',
        'password',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $attributes = [
        'is_admin' => false,
        'is_vendor' => false,
    ];

    protected $hidden = [
        'password',
        'remember_token',
        'supabase_id',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_admin' => 'boolean',
            'is_vendor' => 'boolean',
            'vendor_status' => VendorStatus::class,
        ];
    }

    /**
     * A vendor account the admin approved. Only its menus are shown to committees.
     */
    public function isApprovedVendor(): bool
    {
        return $this->is_vendor && $this->vendor_status === VendorStatus::Approved;
    }

    /**
     * The menus this account listed, when it is a vendor account.
     *
     * @return HasMany<RecommendedVendor, $this>
     */
    public function ownedVendors(): HasMany
    {
        return $this->hasMany(RecommendedVendor::class);
    }

    /**
     * How the account is shown to others: a vendor account by its company, everyone else by name.
     */
    public function displayName(): string
    {
        return $this->company_name ?: $this->name;
    }

    /**
     * @return HasMany<Event, $this>
     */
    public function events(): HasMany
    {
        return $this->hasMany(Event::class);
    }

    /**
     * Supabase owns the password, so a password change does not touch Laravel's own sessions.
     * End them here, except the one that just made the change, and cycle the remember-me token.
     */
    public function endSessions(?string $exceptSessionId = null): void
    {
        $this->forceFill(['remember_token' => Str::random(60)])->save();

        if (config('session.driver') !== 'database') {
            return;
        }

        DB::table(config('session.table', 'sessions'))
            ->where('user_id', $this->id)
            ->when($exceptSessionId, fn ($query, string $id) => $query->where('id', '!=', $id))
            ->delete();
    }

    /**
     * Supabase Auth sends the confirmation email, not Laravel.
     */
    public function sendEmailVerificationNotification(): void
    {
        app(SupabaseAuth::class)->resendConfirmation($this->email);
    }
}
