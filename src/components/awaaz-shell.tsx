import { Link } from "@tanstack/react-router";
import { AudioLines, CircleHelp, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ReactNode } from "react";
export function AwaazShell({ children }: { children: ReactNode }) {
  return (
    <div className="app-shell">
      <header className="site-header">
        <Link to="/" className="brand" aria-label="Awaaz home">
          <span className="brand-mark">
            <AudioLines />
          </span>
          <span>
            Awaaz<span className="brand-hindi">आवाज़</span>
          </span>
        </Link>
        <div className="header-right">
          <span className="citizen-label">FOR EVERY CITIZEN</span>
          <Button asChild variant="ghost">
            <Link to="/help">
              <CircleHelp /> Help & guidance
            </Link>
          </Button>
        </div>
      </header>
      {children}
      <footer className="site-footer">
        <span>
          <ShieldCheck size={16} /> Your words stay yours. No account needed.
        </span>
        <span>Independent assistance. Not a government service.</span>
        <span className="footer-india">
          Made for India <i />
        </span>
      </footer>
    </div>
  );
}
