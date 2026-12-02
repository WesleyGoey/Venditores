import AppLogoIcon from '@/components/app-logo-icon';
import GlassBackdrop from '@/components/glass-backdrop';
import { Link } from '@inertiajs/react';

interface AuthLayoutProps {
    children: React.ReactNode;
    name?: string;
    title?: string;
    description?: string;
}

function Logo({ className }: { className?: string }) {
    return (
        <Link href={route('home')} className={`font-display flex items-center gap-2 font-semibold ${className ?? ''}`}>
            <AppLogoIcon className="fill-primary size-5" />
            Venditores
        </Link>
    );
}

export default function AuthSimpleLayout({ children, title, description }: AuthLayoutProps) {
    return (
        <div className="relative flex min-h-svh items-center justify-center overflow-hidden p-4 sm:p-8">
            <GlassBackdrop />

            <div className="w-full max-w-md">
                <main className="glass flex flex-col justify-center rounded-3xl p-6 sm:p-8">
                    <Logo className="mb-6" />
                    <div className="mb-6 space-y-1.5">
                        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
                        <p className="text-muted-foreground text-sm text-balance">{description}</p>
                    </div>
                    {children}
                </main>
            </div>
        </div>
    );
}
