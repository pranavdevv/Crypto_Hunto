import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Activity, MousePointerClick } from "lucide-react";

interface PurgeDialogProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: (type: "button" | "chart") => void;
}

export function PurgeDialog({ isOpen, onClose, onConfirm }: PurgeDialogProps) {
    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="bg-slate-950 border-red-900 text-slate-100 sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2 text-red-500 text-xl tracking-widest uppercase">
                        <AlertTriangle className="h-6 w-6" />
                        System Purge
                    </DialogTitle>
                    <DialogDescription className="text-slate-400">
                        Select the corrupt system component to purge.
                        <br />
                        <span className="text-red-400 font-bold">
                            WARNING: Incorrect purging costs time and resources.
                        </span>
                    </DialogDescription>
                </DialogHeader>

                <div className="grid grid-cols-2 gap-4 py-4">
                    <Button
                        variant="outline"
                        className="h-32 flex flex-col gap-3 bg-slate-900/50 border-slate-700 hover:bg-red-900/20 hover:border-red-500 hover:text-red-200 transition-all font-mono"
                        onClick={() => onConfirm("button")}
                    >
                        <MousePointerClick className="h-8 w-8" />
                        <span>BUTTON MALFUNCTION</span>
                    </Button>

                    <Button
                        variant="outline"
                        className="h-32 flex flex-col gap-3 bg-slate-900/50 border-slate-700 hover:bg-red-900/20 hover:border-red-500 hover:text-red-200 transition-all font-mono"
                        onClick={() => onConfirm("chart")}
                    >
                        <Activity className="h-8 w-8" />
                        <span>CHART GRAPHIC</span>
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
