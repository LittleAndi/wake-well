import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { getEntriesInRange } from '@/lib/storage';
import { exportToJSON, exportToMarkdown, exportToCSV, downloadFile } from '@/lib/export';
import { Download, CalendarIcon, FileJson, FileText, Table } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';

export function ExportDialog() {
  const [open, setOpen] = useState(false);
  const [fromDate, setFromDate] = useState<Date | undefined>(
    new Date(new Date().setDate(new Date().getDate() - 7))
  );
  const [toDate, setToDate] = useState<Date | undefined>(new Date());

  const handleExport = (formatType: 'json' | 'markdown' | 'csv') => {
    if (!fromDate || !toDate) return;

    const from = format(fromDate, 'yyyy-MM-dd');
    const to = format(toDate, 'yyyy-MM-dd');
    const entries = getEntriesInRange(from, to);

    if (entries.length === 0) {
      alert('No entries found in the selected date range.');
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

    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary" size="sm" className="gap-2">
          <Download className="h-4 w-4" />
          Export
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">Export Data</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4 pt-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-sm text-muted-foreground">From</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="secondary" className="w-full justify-start text-left font-normal">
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
                  <Button variant="secondary" className="w-full justify-start text-left font-normal">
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
        </div>
      </DialogContent>
    </Dialog>
  );
}
