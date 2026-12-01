import { GraduationCap, Plus } from "lucide-react";
import { Button } from "@/global/ui/button";

interface AcademyEmptyStateCardProps {
  readOnly: boolean;
  isInitializingStarter: boolean;
  onInitializeTwoSemester: () => void;
  onInitializeStarter: () => void;
}

export function AcademyEmptyStateCard({
  readOnly,
  isInitializingStarter,
  onInitializeTwoSemester,
  onInitializeStarter,
}: AcademyEmptyStateCardProps) {
  return (
    <div
      data-testid="academy-empty-state"
      className="rounded-xl border border-dashed border-border bg-muted/20 p-5 text-center space-y-2.5"
    >
      <p className="text-xs font-semibold text-foreground">
        {readOnly
          ? "Pengguna ini belum menerbitkan vault Academy Skill Tree."
          : "Belum ada catatan dengan properti YAML Academy di vault aktif."}
      </p>
      <p className="sidra-text-2xs text-muted-foreground max-w-lg mx-auto">
        Tambahkan properti <code className="font-mono">academy_level</code> (
        <code className="font-mono">falsafah</code> s.d. <code className="font-mono">instruksi</code>) pada YAML catatan `.md`, atau buat struktur starter Academy langsung di vault ini.
      </p>
      {!readOnly && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button
            type="button"
            size="sm"
            data-testid="academy-init-2sem"
            disabled={isInitializingStarter}
            className="h-8 text-xs gap-1.5"
            onClick={onInitializeTwoSemester}
          >
            <GraduationCap className="h-3.5 w-3.5" />
            {isInitializingStarter
              ? "Membuat Kurikulum..."
              : "Bangun Kurikulum Perkuliahan 2 Semester (26 Catatan · 7 Folder)"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            data-testid="academy-init-starter"
            disabled={isInitializingStarter}
            className="h-8 text-xs gap-1.5"
            onClick={onInitializeStarter}
          >
            <Plus className="h-3.5 w-3.5" />
            Buat Starter Ringkas (5 Catatan .md)
          </Button>
        </div>
      )}
    </div>
  );
}
