import { type SharedData } from '@/types';
import { Transition } from '@headlessui/react';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { FormEventHandler } from 'react';

import DeleteUser from '@/components/delete-user';
import HeadingSmall from '@/components/heading-small';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import SettingsLayout from '@/layouts/settings/layout';

export default function Profile({ mustVerifyEmail, status }: { mustVerifyEmail: boolean; status?: string }) {
    const { auth } = usePage<SharedData>().props;

    const { data, setData, patch, errors, processing, recentlySuccessful } = useForm({
        name: auth.user.name,
        email: auth.user.email,
        // Only vendor accounts have a company; the server refuses it from anyone else.
        ...(auth.user.is_vendor
            ? {
                  company_name: auth.user.company_name ?? '',
                  vendor_contact: auth.user.vendor_contact ?? '',
                  vendor_website: auth.user.vendor_website ?? '',
              }
            : {}),
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();

        patch(route('profile.update'));
    };

    return (
        <AppLayout>
            <Head title="Profile settings" />

            <SettingsLayout>
                <div className="space-y-6">
                    <HeadingSmall
                        title="Profile"
                        description={
                            auth.user.is_admin || auth.user.is_vendor
                                ? 'A new email only takes effect after you confirm it from that inbox.'
                                : 'Your name shows on vendor reviews you write. A new email only takes effect after you confirm it from that inbox.'
                        }
                    />

                    <form onSubmit={submit} className="space-y-6">
                        {auth.user.is_vendor && (
                            <div className="grid gap-2">
                                <Label htmlFor="company_name" required>
                                    Vendor name
                                </Label>
                                <Input
                                    id="company_name"
                                    className="mt-1 block w-full"
                                    value={data.company_name ?? ''}
                                    onChange={(e) => setData('company_name', e.target.value)}
                                    required
                                    autoComplete="organization"
                                    placeholder="The name committees will see"
                                />
                                <InputError className="mt-2" message={errors.company_name} />
                            </div>
                        )}

                        {auth.user.is_vendor && (
                            <div className="grid gap-6 sm:grid-cols-2">
                                <div className="grid content-start gap-2">
                                    <Label htmlFor="vendor_contact" required>
                                        Contact
                                    </Label>
                                    <Input
                                        id="vendor_contact"
                                        className="mt-1 block w-full"
                                        value={data.vendor_contact ?? ''}
                                        onChange={(e) => setData('vendor_contact', e.target.value)}
                                        required
                                        autoComplete="tel"
                                        placeholder="Phone or WhatsApp number"
                                    />
                                    <InputError className="mt-2" message={errors.vendor_contact} />
                                </div>
                                <div className="grid content-start gap-2">
                                    <Label htmlFor="vendor_website">Social media or website</Label>
                                    <Input
                                        id="vendor_website"
                                        type="url"
                                        className="mt-1 block w-full"
                                        value={data.vendor_website ?? ''}
                                        onChange={(e) => setData('vendor_website', e.target.value)}
                                        autoComplete="url"
                                        placeholder="https://instagram.com/yourvendor"
                                    />
                                    <InputError className="mt-2" message={errors.vendor_website} />
                                </div>
                                <p className="text-muted-foreground -mt-3 text-xs sm:col-span-2">Committees see these on every menu you list.</p>
                            </div>
                        )}

                        <div className="grid gap-2">
                            <Label htmlFor="name" required>
                                Name
                            </Label>

                            <Input
                                id="name"
                                className="mt-1 block w-full"
                                value={data.name}
                                onChange={(e) => setData('name', e.target.value)}
                                required
                                autoComplete="name"
                                placeholder="Full name"
                            />

                            <InputError className="mt-2" message={errors.name} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="email" required>
                                Email address
                            </Label>

                            <Input
                                id="email"
                                type="email"
                                className="mt-1 block w-full"
                                value={data.email}
                                onChange={(e) => setData('email', e.target.value)}
                                required
                                autoComplete="username"
                                placeholder="Email address"
                            />

                            <InputError className="mt-2" message={errors.email} />
                            {status === 'email-change-sent' && (
                                <p className="text-primary text-sm font-medium">
                                    Check your current and new inbox. Your email changes once you confirm the link.
                                </p>
                            )}
                        </div>

                        {mustVerifyEmail && auth.user.email_verified_at === null && (
                            <div>
                                <p className="mt-2 text-sm text-neutral-800">
                                    Your email address is unverified.
                                    <Link
                                        href={route('verification.send')}
                                        method="post"
                                        as="button"
                                        className="rounded-md text-sm text-neutral-600 underline hover:text-neutral-900 focus:ring-2 focus:ring-offset-2 focus:outline-hidden"
                                    >
                                        Click here to re-send the verification email.
                                    </Link>
                                </p>

                                {status === 'verification-link-sent' && (
                                    <div className="mt-2 text-sm font-medium text-green-600">
                                        A new verification link has been sent to your email address.
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="flex items-center gap-4">
                            <Button disabled={processing}>Save</Button>

                            <Transition
                                show={recentlySuccessful}
                                enter="transition ease-in-out"
                                enterFrom="opacity-0"
                                leave="transition ease-in-out"
                                leaveTo="opacity-0"
                            >
                                <p className="text-sm text-neutral-600">Saved</p>
                            </Transition>
                        </div>
                    </form>
                </div>

                <DeleteUser />
            </SettingsLayout>
        </AppLayout>
    );
}
