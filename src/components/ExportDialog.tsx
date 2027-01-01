import { ChangeEvent, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { getAllEntries, getEntriesInRange } from '@/lib/storage';
import { ImportResult, importEntries, parseExport } from '@/lib/import';
import { exportToJSON, exportToMarkdown, exportToCSV, downloadFile } from '@/lib/export';
import { ArrowDownUp, CalendarIcon, FileJson, FileText, Table, Upload } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';

export function ExportDialog() {
  const [open, setOpen] = useState(false);
  const [fromDate, setFromDate] = useState<Date | undefined>(
    new Date(new Date().setDate(new Date().getDate() - 7))
  );
  const [toDate, setToDate] = useState<Date | undefined>(new Date());
  const [everything, setEverything] = useState(false);
  const [imported, setImported] = useState<ImportResult | undefined>();
  const [importError, setImportError] = useState<string | undefined>();
  const fileInput = useRef<HTMLInputElement>(null);

  const handleOpenChange = (next: boolean) => {
    // The page behind holds a day it read before the import. Saving that one would undo the import,
    // so load the page again.
    if (!next && imported && imported.added + imported.updated > 0) {
      window.location.reload();
      return;
    }
    setOpen(next);
    setImported(undefined);
    setImportError(undefined);
  };

  const handleImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    setImportError(undefined);
    try {
      const result = importEntries(parseExport(await file.text()));
      // Add up, so that a second file doesn't hide that the first one changed something
      setImported((before) => ({
        added: (before?.added ?? 0) + result.added,
        updated: (before?.updated ?? 0) + result.updated,
        unchanged: (before?.unchanged ?? 0) + result.unchanged,
      }));
    } catch (e) {
      setImportError(e instanceof Error ? e.message : 'The file could not be read.');
    }
    input.value = ''; // so that the same file can be chosen again
  };

  const handleExport = (formatType: 'json' | 'markdown' | 'csv') => {
    if (!everything && (!fromDate || !toDate)) return;

    const entries = everything
      ? getAllEntries()
      : getEntriesInRange(format(fromDate, 'yyyy-MM-dd'), format(toDate, 'yyyy-MM-dd'));

    if (entries.length === 0) {
      alert(everything ? 'The log is empty.' : 'No entries found in the selected date range.');
      return;
    }

    const timestamp = format(new Date(), 'yyyy-MM-dd');
    
    switch (formatType) {
      case 'json':
        downloadFile(exportToJSON(entries), `sleep-log-${timestamp}.json`, 'application/json');
        break;
      case 'markdown':
        downloadFile(exportToMarkdown(entries), `sleep-log-${timestamp}.md`, 'text/markdown');
        break;
      case 'csv':
        downloadFile(exportToCSV(entries), `sleep-log-${timestamp}.csv`, 'text/csv');
        break;
    }

    handleOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="secondary" size="sm" className="gap-2">
          <ArrowDownUp className="h-4 w-4" />
          Export / Import
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">Export / Import</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4 pt-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-sm text-muted-foreground">From</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="secondary" disabled={everything} className="w-full justify-start text-left font-normal">
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {fromDate ? format(fromDate, 'PP') : 'Pick date'}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={fromDate}
                    onSelect={setFromDate}
                    initialFocus
                    className={cn("p-3 pointer-events-auto")}
                  />
                </PopoverContent>
              </Popover>
            </div>
            
            <div className="space-y-2">
              <Label className="text-sm text-muted-foreground">To</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="secondary" disabled={everything} className="w-full justify-start text-left font-normal">
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {toDate ? format(toDate, 'PP') : 'Pick date'}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={toDate}
                    onSelect={setToDate}
                    initialFocus
                    className={cn("p-3 pointer-events-auto")}
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Checkbox
              id="export-everything"
              checked={everything}
              onCheckedChange={(checked) => setEverything(checked === true)}
            />
            <Label htmlFor="export-everything">Everything</Label>
          </div>

          <div className="space-y-2">
            <Label className="text-sm text-muted-foreground">Format</Label>
            <div className="grid grid-cols-3 gap-2">
              <Button 
                variant="secondary" 
                onClick={() => handleExport('json')}
                className="flex-col h-auto py-4 gap-2"
              >
                <FileJson className="h-5 w-5" />
                <span className="text-xs">JSON</span>
              </Button>
              <Button 
                variant="secondary" 
                onClick={() => handleExport('markdown')}
                className="flex-col h-auto py-4 gap-2"
              >
                <FileText className="h-5 w-5" />
                <span className="text-xs">Markdown</span>
              </Button>
              <Button 
                variant="secondary" 
                onClick={() => handleExport('csv')}
                className="flex-col h-auto py-4 gap-2"
              >
                <Table className="h-5 w-5" />
                <span className="text-xs">CSV</span>
              </Button>
            </div>
          </div>

          <div className="space-y-2 border-t border-border pt-4">
            <p className="text-sm text-muted-foreground">
              Import a JSON export. If a day is already in the log, the version changed last is kept.
            </p>
            <input
              ref={fileInput}
              type="file"
              accept=".json,application/json"
              aria-label="JSON export to import"
              className="hidden"
              onChange={handleImport}
            />
            <Button variant="secondary" className="w-full gap-2" onClick={() => fileInput.current?.click()}>
              <Upload className="h-4 w-4" />
              Import JSON
            </Button>
            {imported && (
              <p role="status" className="text-sm">
                Days added: {imported.added}. Updated: {imported.updated}. Left alone: {imported.unchanged}.
              </p>
            )}
            {importError && (
              <p role="alert" className="text-sm text-destructive">
                Nothing was imported from this file. {importError}
              </p>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
