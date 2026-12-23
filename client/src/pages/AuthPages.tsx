import {
  loginSchema,
  registerSchema,
  type LoginInput,
  type RegisterInput,
} from '@memorymap/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation } from 'react-router-dom';
import beach from '../assets/scene-beach.svg';
import fort from '../assets/scene-fort.svg';
import mountains from '../assets/scene-mountains.svg';
import { Button } from '../components/common/Button';
import { Field } from '../components/common/Field';
import { useLogin, useRegister } from '../features/auth/useAuth';
import { errorMessage } from '../services/api';
import { Wordmark } from '../layouts/Wordmark';

/** The product in one picture: prints from one journey, joined by a route. */
function RouteIllustration() {
  const prints = [
    { src: mountains, className: 'top-[8%] left-[52%] w-[34%] rotate-2' },
    { src: fort, className: 'top-[37%] left-[14%] w-[32%] -rotate-3' },
    { src: beach, className: 'top-[63%] left-[50%] w-[37%] rotate-1' },
  ];
  return (
    <div aria-hidden className="relative hidden overflow-hidden bg-[#dfe6dc] lg:block">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full">
        <path d="M0 0H31C27 17 13 21 17 37S5 60 11 73 29 90 25 100H0Z" fill="#cbd9d4" />
        <path
          d="M69 24C90 45 62 47 45 49S20 72 34 80 56 84 66 78"
          fill="none"
          stroke="#356859"
          strokeWidth="2.5"
          strokeDasharray="7 7"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {prints.map((print) => (
        <span key={print.src} className={`print absolute p-2 pb-7 ${print.className}`}>
          <img src={print.src} alt="" className="aspect-4/3 w-full object-cover" />
        </span>
      ))}
    </div>
  );
}

function AuthFrame(props: {
  title: string;
  intro: string;
  footer: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[minmax(28rem,1fr)_1.25fr]">
      <div className="flex flex-col px-6 py-8 sm:px-14">
        <Wordmark />
        <div className="my-auto w-full max-w-sm py-12">
          <h1 className="text-4xl font-semibold">{props.title}</h1>
          <p className="mt-3 text-lg text-soft">{props.intro}</p>
          <div className="mt-8">{props.children}</div>
          <p className="mt-6 text-soft">{props.footer}</p>
        </div>
      </div>
      <RouteIllustration />
    </main>
  );
}

function FormError({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <p role="alert" className="rounded-md bg-brick-wash px-3 py-2 text-brick">
      {errorMessage(error)}
    </p>
  );
}

export function LoginPage() {
  const login = useLogin();
  const state = useLocation().state as unknown;
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' } satisfies LoginInput,
  });
  const { errors } = formState;
  return (
    <AuthFrame
      title="Every photograph has a story"
      intro="Sign in to discover yours on a map."
      footer={
        <>
          New here?{' '}
          <Link to="/register" state={state} className="font-medium text-sage-deep underline">
            Create an account
          </Link>
        </>
      }
    >
      <form
        noValidate
        onSubmit={(event) => void handleSubmit((values) => login.mutate(values))(event)}
        className="space-y-5"
      >
        <FormError error={login.error} />
        <Field label="Email" error={errors.email?.message}>
          {(control) => (
            <input type="email" autoComplete="email" {...control} {...register('email')} />
          )}
        </Field>
        <Field label="Password" error={errors.password?.message}>
          {(control) => (
            <input
              type="password"
              autoComplete="current-password"
              {...control}
              {...register('password')}
            />
          )}
        </Field>
        <Button type="submit" busy={login.isPending} className="w-full">
          Sign in
        </Button>
      </form>
    </AuthFrame>
  );
}

export function RegisterPage() {
  const signUp = useRegister();
  const state = useLocation().state as unknown;
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '' } satisfies RegisterInput,
  });
  const { errors } = formState;
  return (
    <AuthFrame
      title="Start your map"
      intro="Your photographs are private to your account."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" state={state} className="font-medium text-sage-deep underline">
            Sign in
          </Link>
        </>
      }
    >
      <form
        noValidate
        onSubmit={(event) => void handleSubmit((values) => signUp.mutate(values))(event)}
        className="space-y-5"
      >
        <FormError error={signUp.error} />
        <Field label="Name" error={errors.name?.message}>
          {(control) => <input autoComplete="name" {...control} {...register('name')} />}
        </Field>
        <Field label="Email" error={errors.email?.message}>
          {(control) => (
            <input type="email" autoComplete="email" {...control} {...register('email')} />
          )}
        </Field>
        <Field
          label="Password"
          hint="At least 8 characters, with a letter and a number"
          error={errors.password?.message}
        >
          {(control) => (
            <input
              type="password"
              autoComplete="new-password"
              {...control}
              {...register('password')}
            />
          )}
        </Field>
        <Button type="submit" busy={signUp.isPending} className="w-full">
          Create account
        </Button>
      </form>
    </AuthFrame>
  );
}
