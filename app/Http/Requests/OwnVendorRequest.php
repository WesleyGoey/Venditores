<?php

namespace App\Http\Requests;

use Illuminate\Auth\Access\Response;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Gate;

/**
 * A vendor account listing one of its offerings. Same fields as the admin's form, except the contact and link:
 * the account gives those once, for all its menus.
 */
class OwnVendorRequest extends RecommendedVendorRequest
{
    public function authorize(): Response
    {
        return Gate::inspect('own-vendors');
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return Arr::except(parent::rules(), ['contact', 'website']);
    }
}
