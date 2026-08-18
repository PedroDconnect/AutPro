import { ButtonHTMLAttributes, InputHTMLAttributes, LabelHTMLAttributes, ReactNode } from "react";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`bg-white rounded-2xl shadow-card border border-black/5 p-6 ${className}`}>
      {children}
    </div>
  );
}

export function PageTitle({ children }: { children: ReactNode }) {
  return <h1 className="text-2xl font-semibold text-brand-charcoal mb-1">{children}</h1>;
}

export function PageSubtitle({ children }: { children: ReactNode }) {
  return <p className="text-sm text-brand-charcoal/60 mb-6">{children}</p>;
}

export function Label(props: LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      {...props}
      className={`block text-sm font-medium text-brand-charcoal/80 mb-1.5 ${props.className ?? ""}`}
    />
  );
}

export function StepLabel({
  numero,
  concluido = false,
  children,
}: {
  numero: number;
  concluido?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center gap-2.5 mb-2.5">
      <span
        className={[
          "flex-none w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold transition-colors",
          concluido ? "bg-brand-olive text-white" : "bg-brand-olive/10 text-brand-olive",
        ].join(" ")}
      >
        {numero}
      </span>
      <span className="text-sm font-medium text-brand-charcoal">{children}</span>
    </div>
  );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`w-full rounded-xl border border-black/10 bg-white px-3.5 py-2.5 text-sm text-brand-charcoal placeholder:text-brand-charcoal/35 focus:outline-none focus:ring-2 focus:ring-brand-blue/40 focus:border-brand-blue disabled:bg-black/5 disabled:text-brand-charcoal/40 disabled:cursor-not-allowed ${
        props.className ?? ""
      }`}
    />
  );
}

type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed";
  const variants: Record<ButtonVariant, string> = {
    primary: "bg-brand-olive text-white hover:bg-brand-olive/90",
    secondary: "bg-white text-brand-charcoal border border-black/10 hover:bg-black/[0.03]",
    danger: "bg-white text-red-700 border border-red-200 hover:bg-red-50",
    ghost: "text-brand-blue hover:bg-brand-blue/5",
  };
  return <button {...props} className={`${base} ${variants[variant]} ${className}`} />;
}

export function EmptyState({ title, description }: { title: string; description?: string }) {
  return (
    <div className="text-center py-12 px-4">
      <p className="text-brand-charcoal font-medium">{title}</p>
      {description && <p className="text-sm text-brand-charcoal/55 mt-1">{description}</p>}
    </div>
  );
}

export function LoadingState({ message }: { message: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-12 text-brand-charcoal/70">
      <span className="w-4 h-4 rounded-full border-2 border-brand-olive border-t-transparent animate-spin" />
      <span className="text-sm">{message}</span>
    </div>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="rounded-xl border border-red-200 bg-red-50 text-red-700 text-sm px-4 py-3">
      {message}
    </div>
  );
}
