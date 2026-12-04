<?php

namespace App\Http\Requests;

use App\Models\RecommendedVendor;
use Closure;
use Illuminate\Auth\Access\Response;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;

/**
 * Menus a user ticked in one vendor's menu list. Each menu becomes its own quote.
 */
class StoreMenuQuotesRequest extends FormRequest
{
    public function authorize(): Response
    {
        return Gate::inspect('update', $this->route('event'));
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'quotes' => ['required', 'array', 'min:1', 'max:50'],
            'quotes.*.menu_id' => ['required', 'integer', 'distinct', function (string $attribute, mixed $id, Closure $fail): void {
                if (! RecommendedVendor::query()->approved()->whereKey($id)->exists()) {
                    $fail('One of the chosen menus is not available any more.');
                }
            }],
            'quotes.*.vendor_name' => ['required', 'string', 'max:255'],
            'quotes.*.vendor_contact' => ['nullable', 'string', 'max:255'],
            'quotes.*.price' => ['required', 'integer', 'min:0', 'max:'.StoreEventRequest::MAX_BUDGET],
            'quotes.*.notes' => ['nullable', 'string', 'max:5000'],
        ];
    }
}
