import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  useSettings,
  updateSettings,
  resetSettings,
  getDefaults,
  type Settings,
} from "@/lib/settings-store";

interface SettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface SettingRowProps {
  label: string;
  field: keyof Settings;
  value: number;
  min: number;
  max: number;
  step: number;
}

function SettingRow({ label, field, value, min, max, step }: SettingRowProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label>{label}</Label>
        <span className="text-muted-foreground text-sm tabular-nums">
          {value}
        </span>
      </div>
      <Slider
        min={min}
        max={max}
        step={step}
        value={[value]}
        onValueChange={([v]) => updateSettings({ [field]: v })}
      />
    </div>
  );
}

export function SettingsDialog({ open, onOpenChange }: SettingsDialogProps) {
  const settings = useSettings();
  const defaults = getDefaults();
  const isDefault =
    settings.moveSpeed === defaults.moveSpeed &&
    settings.shiftMultiplier === defaults.shiftMultiplier &&
    settings.orbitDamping === defaults.orbitDamping;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Settings</DialogTitle>
        </DialogHeader>
        <div className="space-y-6 py-4">
          <SettingRow
            label="Move Speed"
            field="moveSpeed"
            value={settings.moveSpeed}
            min={1}
            max={30}
            step={0.5}
          />
          <SettingRow
            label="Shift Multiplier"
            field="shiftMultiplier"
            value={settings.shiftMultiplier}
            min={1}
            max={5}
            step={0.25}
          />
          <SettingRow
            label="Orbit Damping"
            field="orbitDamping"
            value={settings.orbitDamping}
            min={0.01}
            max={0.3}
            step={0.01}
          />
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={resetSettings}
            disabled={isDefault}
          >
            Reset to defaults
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
