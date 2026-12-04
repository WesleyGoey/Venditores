<?php

namespace App\Http\Requests;

use App\Enums\QuoteStatus;
use App\Models\RecommendedVendor;
use Closure;
use Illuminate\Auth\Access\Response;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class StoreQuoteRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): Response
    {
        return Gate::inspect('update', $this->route('event'));
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            // Set when the quote comes from a registered vendor, which makes it reviewable later. All menus belong to one vendor.
            'menu_ids' => ['nullable', 'array', 'max:50', function (string $attribute, mixed $ids, Closure $fail): void {
                $menus = RecommendedVendor::query()->approved()->whereKey(collect($ids)->unique()->all())->get(['id', 'user_id']);

                if ($menus->count() !== collect($ids)->unique()->count()) {
                    $fail('One of the chosen menus is not available any more.');
                } elseif ($menus->pluck('user_id')->unique()->count() > 1 || ($menus->count() > 1 && $menus->first()->user_id === null)) {
                    $fail('A quote can only hold menus of one vendor.');
                }
            }],
            'menu_ids.*' => ['integer', 'distinct'],
            'vendor_name' => ['required', 'string', 'max:255'],
            'vendor_contact' => ['nullable', 'string', 'max:255'],
            'price' => ['required', 'integer', 'min:0', 'max:'.StoreEventRequest::MAX_BUDGET],
            'notes' => ['nullable', 'string', 'max:5000'],
            'status' => ['sometimes', Rule::enum(QuoteStatus::class)],
        ];
    }
}
