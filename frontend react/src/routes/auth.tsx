import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";

export const Route = createFileRoute("/auth")({
  component: AuthPage,
  head: () => ({
    meta: [
      { title: "Connexion - memesGen" },
      { name: "description", content: "Connexion ou inscription pour publier un meme." },
    ],
  }),
});

function AuthPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [publishingPending, setPublishingPending] = useState(false);

  const { data: auth } = useQuery({
    queryKey: ["auth"],
    queryFn: () => api.me(),
  });

  const finish = async (message: string) => {
    queryClient.invalidateQueries({ queryKey: ["auth"] });

    if (api.hasPendingPublish()) {
      try {
        setPublishingPending(true);
        await api.publishPendingMeme();
        api.clearDraft();
        queryClient.invalidateQueries({ queryKey: ["memes"] });
        toast.success("Meme publie dans votre galerie");
        navigate({ to: "/gallery" });
        return;
      } catch (error) {
        toast.error((error as Error).message);
      } finally {
        setPublishingPending(false);
      }
    }

    toast.success(message);
    queryClient.invalidateQueries({ queryKey: ["memes"] });
    navigate({ to: "/" });
  };

  const login = useMutation({
    mutationFn: () => api.login(username, password),
    onSuccess: () => void finish("Connecte"),
    onError: (error) => toast.error((error as Error).message),
  });

  const register = useMutation({
    mutationFn: () => api.register(username, password),
    onSuccess: () => void finish("Compte cree"),
    onError: (error) => toast.error((error as Error).message),
  });

  const logout = useMutation({
    mutationFn: () => api.logout(),
    onSuccess: () => {
      toast.success("Deconnecte");
      queryClient.invalidateQueries({ queryKey: ["auth"] });
    },
  });

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (mode === "login") login.mutate();
    else register.mutate();
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <Card className="w-full max-w-md border-border/60 p-6 shadow-card">
          {auth?.authenticated ? (
            <div className="space-y-5 text-center">
              <div>
                <h1 className="font-display text-2xl font-bold">Vous etes connecte</h1>
                <p className="mt-2 text-sm text-muted-foreground">
                  Les prochains memes publies seront associes a {auth.user?.username}.
                </p>
              </div>
              <div className="flex justify-center gap-2">
                <Button onClick={() => void finish("Deja connecte")} disabled={publishingPending}>
                  {api.hasPendingPublish() ? "Publier le meme en attente" : "Publier un meme"}
                </Button>
                <Button variant="outline" onClick={() => logout.mutate()}>Deconnexion</Button>
              </div>
            </div>
          ) : (
            <form className="space-y-5" onSubmit={submit}>
              <div>
                <h1 className="font-display text-2xl font-bold">
                  {mode === "login" ? "Connexion" : "Inscription"}
                </h1>
                <p className="mt-2 text-sm text-muted-foreground">
                  Identifiez-vous uniquement au moment de publier pour garder le nom du createur.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="username">Utilisateur</Label>
                <Input
                  id="username"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  autoComplete="username"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Mot de passe</Label>
                <Input
                  id="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  type="password"
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  required
                />
              </div>

              <Button className="w-full" disabled={!username || !password || login.isPending || register.isPending || publishingPending}>
                {publishingPending ? "Publication..." : mode === "login" ? "Connexion" : "Inscription"}
              </Button>

              <button
                type="button"
                className="w-full text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                onClick={() => setMode(mode === "login" ? "register" : "login")}
              >
                {mode === "login" ? "Creer un compte" : "J'ai deja un compte"}
              </button>
            </form>
          )}
        </Card>
      </main>
      <Footer />
    </div>
  );
}
