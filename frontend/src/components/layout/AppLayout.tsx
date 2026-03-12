import type { ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { Button } from "@heroui/react";

const navItems = [
  { label: "首页", to: "/" },
  { label: "工作台", to: "/workspace" },
];

type AppLayoutProps = {
  children: ReactNode;
};

export default function AppLayout({ children }: AppLayoutProps) {
  return (
    <div className="min-h-dvh bg-default-50 text-default-900">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
          <Link to="/" className="text-base font-semibold">
            Joy Novel Polisher
          </Link>
          <nav className="flex items-center gap-4 text-sm">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  isActive
                    ? "text-primary font-medium"
                    : "text-default-500 hover:text-default-800"
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <Button color="primary" radius="sm" variant="flat">
            新建运行
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-6">{children}</main>
    </div>
  );
}
