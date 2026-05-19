import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { api, type Meme } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Trash2, Download, ImageOff, Pencil, Eye, Share2, X } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/gallery")({
  component: GalleryPage,
  head: () => ({
    meta: [
      { title: "Ma galerie - memesGen" },
      { name: "description", content: "Vos memes publies avec memesGen." },
      { property: "og:title", content: "Ma galerie - memesGen" },
      { property: "og:description", content: "Vos memes publies avec memesGen." },
    ],
  }),
});

function GalleryPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [selected, setSelected] = useState<Meme | null>(null);

  const { data: auth, isLoading: authLoading } = useQuery({
    queryKey: ["auth"],
    queryFn: () => api.me(),
  });

  useEffect(() => {
    if (!authLoading && !auth?.authenticated) {
      toast.message("Connectez-vous pour acceder a votre galerie.");
      navigate({ to: "/auth" });
    }
  }, [authLoading, auth?.authenticated, navigate]);

  const { data: memes = [], isLoading } = useQuery({
    queryKey: ["memes"],
    queryFn: () => api.listMemes(),
    enabled: Boolean(auth?.authenticated),
  });

  const del = useMutation({
    mutationFn: (id: string) => api.deleteMeme(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["memes"] });
      toast.success("Meme supprime");
    },
  });

  /** Uses native sharing when available, then records the share on the owner-protected API. */
  const share = async (meme: Meme) => {
    try {
      if (navigator.share) {
        await navigator.share({ title: meme.title, text: "Cree avec memesGen", url: meme.image_url });
      } else {
        await navigator.clipboard.writeText(meme.image_url);
        toast.success("Lien copie");
      }
      await api.shareMeme(meme.id);
    } catch {
      toast.error("Partage annule");
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">
        <section className="border-b border-border/60 bg-gradient-hero py-16 text-white">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h1 className="font-display text-4xl font-bold sm:text-5xl">Ma galerie</h1>
            <p className="mt-2 max-w-xl text-white/75">Les memes publies avec votre compte.</p>
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
          {authLoading || isLoading ? (
            <Skeleton />
          ) : memes.length === 0 ? (
            <Empty />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {memes.map((m) => (
                <MemeCard
                  key={m.id}
                  meme={m}
                  onView={() => setSelected(m)}
                  onShare={() => void share(m)}
                  onDelete={() => del.mutate(m.id)}
                />
              ))}
            </div>
          )}
        </section>
      </main>
      {selected && <PreviewModal meme={selected} onClose={() => setSelected(null)} onShare={() => void share(selected)} />}
      <Footer />
    </div>
  );
}

function MemeCard({
  meme,
  onView,
  onShare,
  onDelete,
}: {
  meme: Meme;
  onView: () => void;
  onShare: () => void;
  onDelete: () => void;
}) {
  return (
    <Card className="group overflow-hidden border-border/60 p-0 shadow-soft transition-smooth hover:-translate-y-1 hover:shadow-card">
      <button type="button" className="aspect-square w-full overflow-hidden bg-secondary" onClick={onView}>
        <img
          src={meme.image_url}
          alt={meme.title}
          loading="lazy"
          className="h-full w-full object-cover transition-smooth group-hover:scale-105"
        />
      </button>
      <div className="space-y-3 p-4">
        <div>
          <h3 className="line-clamp-1 font-semibold">{meme.title}</h3>
          <p className="text-xs text-muted-foreground">
            {new Date(meme.created_at).toLocaleString("fr-FR")}
          </p>
        </div>
        <div className="grid grid-cols-5 gap-2">
          <Button size="sm" variant="secondary" onClick={onView} aria-label="Visualiser">
            <Eye className="h-3.5 w-3.5" />
          </Button>
          <Button size="sm" variant="secondary" onClick={onShare} aria-label="Partager">
            <Share2 className="h-3.5 w-3.5" />
          </Button>
          <Button asChild size="sm" variant="secondary" aria-label="Telecharger">
            <a href={meme.image_url} download={`${meme.title}.png`}>
              <Download className="h-3.5 w-3.5" />
            </a>
          </Button>
          <Button asChild size="sm" variant="default" aria-label="Modifier">
            <Link to="/" search={{ edit: meme.id }}>
              <Pencil className="h-3.5 w-3.5" />
            </Link>
          </Button>
          <Button size="sm" variant="ghost" onClick={onDelete} aria-label="Supprimer">
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        </div>
      </div>
    </Card>
  );
}

function PreviewModal({ meme, onClose, onShare }: { meme: Meme; onClose: () => void; onShare: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 py-8">
      <div className="w-full max-w-4xl overflow-hidden rounded-lg bg-background shadow-card">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <h2 className="truncate font-display text-xl font-semibold">{meme.title}</h2>
          <Button size="icon" variant="ghost" onClick={onClose} aria-label="Fermer">
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="max-h-[70vh] bg-secondary p-3">
          <img src={meme.image_url} alt={meme.title} className="mx-auto max-h-[64vh] w-auto max-w-full rounded-md object-contain" />
        </div>
        <div className="flex flex-wrap justify-end gap-2 border-t border-border px-4 py-3">
          <Button variant="secondary" onClick={onShare} className="gap-2">
            <Share2 className="h-4 w-4" /> Partager
          </Button>
          <Button asChild className="gap-2">
            <a href={meme.image_url} download={`${meme.title}.png`}>
              <Download className="h-4 w-4" /> Telecharger
            </a>
          </Button>
        </div>
      </div>
    </div>
  );
}

function Empty() {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-secondary/30 px-6 py-20 text-center">
      <ImageOff className="h-10 w-10 text-muted-foreground" />
      <h2 className="mt-4 font-display text-xl font-semibold">Aucun meme pour l'instant</h2>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        Creez votre premier meme depuis l'editeur. Il apparaitra ici apres publication.
      </p>
      <Button asChild className="mt-6">
        <Link to="/">Ouvrir l'editeur</Link>
      </Button>
    </div>
  );
}

function Skeleton() {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="aspect-square animate-pulse rounded-lg bg-secondary" />
      ))}
    </div>
  );
}
