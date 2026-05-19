import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { MemeEditor } from "@/components/MemeEditor";
import { api } from "@/lib/api";
import { Sparkles, Zap, Image as ImageIcon, X } from "lucide-react";
import { Button } from "@/components/ui/button";

type IndexSearch = { edit?: string };

export const Route = createFileRoute("/")({
  component: Index,
  validateSearch: (s: Record<string, unknown>): IndexSearch => ({
    edit: typeof s.edit === "string" ? s.edit : undefined,
  }),
  head: () => ({
    meta: [
      { title: "memesGen — Générateur de mèmes SUPINFO" },
      { name: "description", content: "Créez, téléchargez et partagez vos mèmes en quelques secondes. Projet SUPINFO." },
      { property: "og:title", content: "memesGen — Générateur de mèmes SUPINFO" },
      { property: "og:description", content: "Créez, téléchargez et partagez vos mèmes en quelques secondes." },
    ],
  }),
});

function Index() {
  const { edit } = Route.useSearch();
  const navigate = useNavigate();
  const { data: editingMeme } = useQuery({
    queryKey: ["meme", edit],
    queryFn: () => (edit ? api.getMeme(edit) : Promise.resolve(null)),
    enabled: Boolean(edit),
  });

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">
        <Hero />
        <section id="editor" className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
                {editingMeme ? "Modification" : "L'éditeur"}
              </h2>
              <p className="mt-2 text-muted-foreground">
                {editingMeme
                  ? `Vous modifiez « ${editingMeme.title} ».`
                  : "Importez une image, ajoutez du texte, déplacez-le, exportez."}
              </p>
            </div>
            {editingMeme && (
              <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => navigate({ to: "/", search: {} })}>
                <X className="h-4 w-4" /> Quitter le mode édition
              </Button>
            )}
          </div>
          <MemeEditor
            key={editingMeme?.id ?? "new"}
            editingMeme={editingMeme ?? null}
            onSaved={() => navigate({ to: "/gallery" })}
          />
        </section>
        <Features />
      </main>
      <Footer />
    </div>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden bg-gradient-hero text-white">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_120%,rgba(255,255,255,0.15),transparent_50%)]" />
      <div className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs uppercase tracking-widest backdrop-blur">
          <Sparkles className="h-3 w-3" /> Projet d'admission SUPINFO
        </div>
        <h1 className="mt-6 max-w-3xl font-display text-5xl font-bold leading-[1.05] text-balance sm:text-6xl md:text-7xl">
          Créez des mèmes <span className="bg-gradient-to-r from-primary-glow to-white bg-clip-text text-transparent">en quelques secondes</span>.
        </h1>
        <p className="mt-6 max-w-xl text-lg text-white/75">
          memesGen est un studio simple et puissant pour générer, télécharger et partager vos mèmes. Aucune inscription.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <a
            href="#editor"
            className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-3 text-sm font-semibold text-brand shadow-glow transition-smooth hover:-translate-y-0.5 hover:bg-white/90"
          >
            <Zap className="h-4 w-4" /> Commencer maintenant
          </a>
          <Link
            to="/gallery"
            className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/5 px-5 py-3 text-sm font-semibold text-white backdrop-blur transition-smooth hover:bg-white/10"
          >
            <ImageIcon className="h-4 w-4" /> Voir la galerie
          </Link>
        </div>
      </div>
    </section>
  );
}

function Features() {
  const items = [
    { title: "Calques multiples", desc: "Ajoutez plusieurs textes, chacun avec sa police, ses couleurs et sa position.", icon: Sparkles },
    { title: "Édition libre", desc: "Glissez chaque texte sur l'image et choisissez vos couleurs avec la pipette.", icon: ImageIcon },
    { title: "Modifications à volonté", desc: "Reprenez n'importe quel mème depuis la galerie pour le retoucher.", icon: Zap },
  ];
  return (
    <section className="border-t border-border/60 bg-secondary/40">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-16 sm:grid-cols-3 sm:px-6">
        {items.map((it) => (
          <div key={it.title} className="rounded-2xl border border-border/60 bg-card p-6 shadow-soft transition-smooth hover:-translate-y-1 hover:shadow-card">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-brand text-primary-foreground shadow-glow">
              <it.icon className="h-5 w-5" />
            </div>
            <h3 className="mt-4 font-display text-lg font-semibold">{it.title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{it.desc}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
