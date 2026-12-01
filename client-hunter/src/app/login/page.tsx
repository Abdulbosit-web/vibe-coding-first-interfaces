import { LoginForm } from "./LoginForm";

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="glass w-full max-w-sm p-7">
        <div className="text-xs tracking-[.3em] text-tiffany/80">CLIENT HUNTER</div>
        <h1 className="mb-6 mt-1 text-2xl font-semibold">Вход</h1>
        <LoginForm />
      </div>
    </div>
  );
}
