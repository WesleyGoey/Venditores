<?php

namespace App\Http\Controllers\Auth;

use App\Enums\VendorStatus;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\SupabaseAuth;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class RegisteredUserController extends Controller
{
    /**
     * Show the registration page.
     */
    public function create(): Response
    {
        return Inertia::render('auth/register');
    }

    /**
     * Handle an incoming registration request.
     *
     * @throws ValidationException
     */
    public function store(Request $request, SupabaseAuth $supabase): RedirectResponse
    {
        $request->validate([
            'company_name' => ['nullable', 'required_if:account_type,vendor', 'string', 'max:255'],
            // A vendor gives how to reach it once, here, and every menu it lists shows it.
            'vendor_contact' => ['nullable', 'required_if:account_type,vendor', 'string', 'max:255'],
            'vendor_website' => ['nullable', 'url:http,https', 'max:255'],
            'name' => 'required|string|max:255',
            'email' => 'required|string|lowercase|email|max:255|unique:'.User::class,
            'password' => ['required', 'confirmed', Rules\Password::defaults()],
            'account_type' => ['nullable', 'in:user,vendor'],
        ], attributes: ['company_name' => 'vendor name', 'vendor_contact' => 'contact', 'vendor_website' => 'social media or website']);

        // Supabase stores the real password and emails the confirmation link.
        $supabaseId = $supabase->signUp($request->email, $request->password, $request->name);

        $isVendor = $request->account_type === 'vendor';

        $user = User::create([
            'name' => $request->name,
            'company_name' => $isVendor ? $request->company_name : null,
            'vendor_contact' => $isVendor ? $request->vendor_contact : null,
            'vendor_website' => $isVendor ? $request->vendor_website : null,
            'email' => $request->email,
            'password' => Str::random(40),
        ]);

        // A vendor account waits for the admin before committees see its menus.
        $user->forceFill(['supabase_id' => $supabaseId, 'is_vendor' => $isVendor, 'vendor_status' => $isVendor ? VendorStatus::Pending : null])->save();

        Auth::login($user);

        return to_route('events.index');
    }
}
