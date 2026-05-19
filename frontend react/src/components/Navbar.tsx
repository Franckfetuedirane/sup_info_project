import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import logo from "@/assets/supinfo-logo.png";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";

export function Navbar() {
  const queryClient = useQueryClient();
  // The navbar owns only session display and logout; auth forms live on /auth.
  const { data: auth } = useQuery({
    queryKey: ["auth"],
    queryFn: () => api.me(),
  });

  const logout = useMutation({
    mutationFn: () => api.logout(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["auth"] });
      queryClient.invalidateQueries({ queryKey: ["memes"] });
      toast.success("Deconnecte");
    },
  });

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/60 bg-background/90 backdrop-blur-xl">
      <div className="grid min-h-16 w-full grid-cols-[minmax(116px,1fr)_auto_minmax(116px,1fr)] items-center gap-3 px-4 py-3 sm:px-6">
        <Link to="/" className="group flex items-center gap-3 justify-self-start">
          <img src={logo} alt="SUPINFO" className="h-9 w-9 rounded-md shadow-soft transition-smooth group-hover:scale-105" />
          <div className="hidden leading-tight sm:block">
            <div className="font-display text-lg font-bold tracking-tight">
              memes<span className="text-primary">Gen</span>
            </div>
            <div className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">by SUPINFO</div>
          </div>
        </Link>

        <nav className="flex items-center justify-center gap-1 text-sm font-medium sm:gap-2">
          <Link
            to="/"
            activeOptions={{ exact: true }}
            className="rounded-md px-3 py-2 text-muted-foreground transition-smooth hover:bg-secondary hover:text-foreground"
            activeProps={{ className: "bg-secondary text-foreground" }}
          >
            Creer
          </Link>
          <Link
            to="/gallery"
            className="rounded-md px-3 py-2 text-muted-foreground transition-smooth hover:bg-secondary hover:text-foreground"
            activeProps={{ className: "bg-secondary text-foreground" }}
          >
            Galerie
          </Link>
        </nav>

        <div className="justify-self-end">
          {auth?.authenticated ? (
            <div className="flex items-center gap-2">
              <span className="max-w-[150px] truncate rounded-md bg-secondary px-3 py-2 text-sm font-medium text-foreground">
                {auth.user?.username}
              </span>
              <Button size="sm" variant="ghost" onClick={() => logout.mutate()}>
                Deconnexion
              </Button>
            </div>
          ) : (
            <Button asChild size="sm">
              <Link to="/auth">Connexion</Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
