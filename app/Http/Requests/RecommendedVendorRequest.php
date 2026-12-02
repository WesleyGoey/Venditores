<?php

namespace App\Http\Requests;

use App\Support\VendorCategories;
use Illuminate\Auth\Access\Response;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class RecommendedVendorRequest extends FormRequest
{
    public function authorize(): Response
    {
        return Gate::inspect('manage-vendors');
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'category' => ['required', 'string', Rule::in(VendorCategories::all())],
            'description' => ['nullable', 'string', 'max:2000'],
            'contact' => ['nullable', 'string', 'max:255'],
            'website' => ['nullable', 'url:http,https', 'max:255'],
            // price_estimate is the price per unit, so a unit only makes sense next to a price.
            'price_estimate' => ['nullable', 'integer', 'min:0', 'max:'.StoreEventRequest::MAX_BUDGET],
            'unit' => ['nullable', 'required_with:price_estimate', 'string', 'max:50'],
        ];
    }
}
