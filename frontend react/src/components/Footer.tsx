import logo from "@/assets/supinfo-logo.png";

export function Footer() {
  return (
    <footer className="border-t border-border/60 bg-background">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-center gap-3">
          <img src={logo} alt="SUPINFO" className="h-8 w-8 rounded-md" />
          <p className="text-sm text-muted-foreground">
            © {new Date().getFullYear()} memesGen — Projet d'admission SUPINFO.
          </p>
        </div>
        <p className="text-xs text-muted-foreground">
          Construit avec React js et Django REST Framework api.
        </p>
      </div>
    </footer>
  );
}
