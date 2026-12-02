<?php

namespace App\Enums;

enum EventStatus: string
{
    case Ongoing = 'ongoing';
    case Completed = 'completed';

    public function label(): string
    {
        return match ($this) {
            self::Ongoing => 'Not completed',
            self::Completed => 'Completed',
        };
    }
}
