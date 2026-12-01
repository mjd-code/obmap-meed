import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/global/ui/dialog';
import { Button } from '@/global/ui/button';
import { Checkbox } from '@/global/ui/checkbox';
import { Input } from '@/global/ui/input';
import { Label } from '@/global/ui/label';
import { GitBranch, Shield, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { VcsCloudService } from '@/domains/vcs/shared/api/VcsCloudService';
import { useVcsStore } from '@/domains/vcs/shared/stores/useVcsStore';

interface VcsCreateBranchModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vaultId: string;
  userId: string;
  canManageProtection?: boolean;
}

export const VcsCreateBranchModal: React.FC<VcsCreateBranchModalProps> = ({
  open,
  onOpenChange,
  vaultId,
  userId,
  canManageProtection = false,
}) => {
  const [name, setName] = useState('');
  const [isProtected, setIsProtected] = useState(false);
  const [autoDeleteOnMerge, setAutoDeleteOnMerge] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { loadBranches, setActiveBranch } = useVcsStore();

  const handleCreate = async () => {
    const trimmed = name.trim().toLowerCase().replace(/\s+/g, '-');
    if (!trimmed) {
      toast.error('Nama branch wajib diisi');
      return;
    }

    setIsSubmitting(true);
    try {
      const newBranch = await VcsCloudService.createBranch({
        vaultId,
        name: trimmed,
        isProtected: canManageProtection ? isProtected : false,
        autoDeleteOnMerge,
        createdBy: userId,
      });

      await loadBranches(vaultId, userId);
      setActiveBranch(newBranch.id, newBranch.name);
      toast.success(`Cabang "${newBranch.name}" berhasil dibuat dan diaktifkan`);
      setName('');
      setIsProtected(false);
      setAutoDeleteOnMerge(false);
      onOpenChange(false);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : undefined;
      toast.error(msg || 'Gagal membuat branch');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-semibold">
            <GitBranch className="w-4 h-4 text-primary" />
            Buat Cabang Baru (New Branch)
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2 text-xs">
          <div>
            <label className="text-muted-foreground block mb-1 font-medium">Nama Cabang</label>
            <Input
              placeholder="contoh: fitur-alur-kerja atau riset-ai"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-8 text-xs font-mono"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleCreate();
                }
              }}
            />
            <span className="sidra-text-xs text-muted-foreground mt-1 block">
              Format otomatis: huruf kecil tanpa spasi (dipisahkan tanda hubung).
            </span>
          </div>

          {canManageProtection && (
            <div className="flex items-center justify-between gap-3 p-2.5 rounded border border-border/50 bg-muted/20">
              <Label htmlFor="vcs-branch-protected" className="space-y-0.5 cursor-pointer flex-1 font-normal">
                <div className="flex items-center gap-1.5 font-medium text-foreground">
                  <Shield className="w-3.5 h-3.5 text-warning" />
                  Kunci Cabang (Branch Protection)
                </div>
                <div className="sidra-text-xs text-muted-foreground">
                  Hanya Admin &amp; Owner yang dapat menggabungkan perubahan ke cabang ini.
                </div>
              </Label>
              <Checkbox
                id="vcs-branch-protected"
                checked={isProtected}
                onCheckedChange={(checked) => setIsProtected(checked === true)}
              />
            </div>
          )}

          <div className="flex items-center justify-between gap-3 p-2.5 rounded border border-border/50 bg-muted/20">
            <Label htmlFor="vcs-branch-auto-delete" className="space-y-0.5 cursor-pointer flex-1 font-normal">
              <div className="font-medium text-foreground">Hapus Otomatis Pasca-Merge</div>
              <div className="sidra-text-xs text-muted-foreground">
                Arsipkan cabang ini secara otomatis setelah berhasil digabungkan.
              </div>
            </Label>
            <Checkbox
              id="vcs-branch-auto-delete"
              checked={autoDeleteOnMerge}
              onCheckedChange={(checked) => setAutoDeleteOnMerge(checked === true)}
            />
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)} className="h-8 text-xs">
            Batal
          </Button>
          <Button size="sm" onClick={handleCreate} disabled={isSubmitting} className="h-8 text-xs gap-1.5">
            {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <GitBranch className="w-3.5 h-3.5" />}
            Buat Cabang
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};