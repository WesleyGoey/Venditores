<?php

namespace App\Http\Requests\Settings;

use App\Models\User;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ProfileUpdateRequest extends FormRequest
{
    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            // Only vendor accounts have a company, and its name is what the navbar shows.
            'company_name' => [Rule::requiredIf($this->user()->is_vendor), Rule::prohibitedIf(! $this->user()->is_vendor), 'nullable', 'string', 'max:255'],
            // A vendor's contact and link show on every menu it lists.
            'vendor_contact' => [Rule::requiredIf($this->user()->is_vendor), Rule::prohibitedIf(! $this->user()->is_vendor), 'nullable', 'string', 'max:255'],
            'vendor_website' => [Rule::prohibitedIf(! $this->user()->is_vendor), 'nullable', 'url:http,https', 'max:255'],

            'email' => [
                'required',
                'string',
                'lowercase',
                'email',
                'max:255',
                Rule::unique(User::class)->ignore($this->user()->id),
            ],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return ['company_name' => 'vendor name', 'vendor_contact' => 'contact', 'vendor_website' => 'social media or website'];
    }
}
