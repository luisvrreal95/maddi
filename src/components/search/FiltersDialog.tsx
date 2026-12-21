import React, { useState, useEffect, useMemo } from 'react';
import { SlidersHorizontal, Zap, Sun, Monitor, LayoutGrid, CalendarIcon } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Badge } from '@/components/ui/badge';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { DateRange } from 'react-day-picker';

interface FiltersDialogProps {
  onFiltersChange: (filters: Record<string, string[]>) => void;
  resultsCount: number;
  onFiltersPreview?: ((filters: Record<string, any>) => number) | undefined;
}

const FiltersDialog: React.FC<FiltersDialogProps> = ({ onFiltersChange, resultsCount, onFiltersPreview }) => {
  const [open, setOpen] = useState(false);
  const [filters, setFilters] = useState<Record<string, string[]>>({
    priceRange: [],
    traffic: [],
    size: [],
    billboardType: [],
    illumination: [],
    order: [],
  });

  // Price range slider state
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 200000]);
  
  // Date range state
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);

  const updateFilter = (key: string, value: string) => {
    setFilters(prev => {
      const current = prev[key] || [];
      if (current.includes(value)) {
        return { ...prev, [key]: current.filter(v => v !== value) };
      }
      return { ...prev, [key]: [...current, value] };
    });
  };

  const clearFilters = () => {
    const clearedFilters = {
      priceRange: [],
      traffic: [],
      size: [],
      billboardType: [],
      illumination: [],
      order: [],
    };
    setFilters(clearedFilters);
    setPriceRange([0, 200000]);
    setDateRange(undefined);
  };

  const applyFilters = () => {
    // Convert price slider to filter values
    const priceFilters: string[] = [];
    if (priceRange[0] <= 10000 && priceRange[1] >= 0) priceFilters.push('budget');
    if (priceRange[0] <= 25000 && priceRange[1] >= 10000) priceFilters.push('standard');
    if (priceRange[0] <= 50000 && priceRange[1] >= 25000) priceFilters.push('premium');
    if (priceRange[1] >= 50000) priceFilters.push('exclusive');

    // Include date range if selected
    const dateRangeFilter = dateRange?.from && dateRange?.to ? {
      from: dateRange.from.toISOString().split('T')[0],
      to: dateRange.to.toISOString().split('T')[0],
    } : undefined;

    const finalFilters: Record<string, any> = {
      ...filters,
      priceRange: priceFilters,
      dateRange: dateRangeFilter,
    };
    onFiltersChange(finalFilters);
    setOpen(false);
  };

  const hasDateFilter = dateRange?.from !== undefined;
  const hasActiveFilters = Object.values(filters).some(arr => arr.length > 0) || priceRange[0] > 0 || priceRange[1] < 200000 || hasDateFilter;
  const activeFiltersCount = Object.values(filters).reduce((acc, arr) => acc + arr.length, 0) + (priceRange[0] > 0 || priceRange[1] < 200000 ? 1 : 0) + (hasDateFilter ? 1 : 0);

  // Calculate preview count based on current filter state
  const previewCount = useMemo(() => {
    if (!onFiltersPreview) return resultsCount;
    
    const priceFilters: string[] = [];
    if (priceRange[0] <= 10000 && priceRange[1] >= 0) priceFilters.push('budget');
    if (priceRange[0] <= 25000 && priceRange[1] >= 10000) priceFilters.push('standard');
    if (priceRange[0] <= 50000 && priceRange[1] >= 25000) priceFilters.push('premium');
    if (priceRange[1] >= 50000) priceFilters.push('exclusive');

    const dateRangeFilter = dateRange?.from && dateRange?.to ? {
      from: dateRange.from.toISOString().split('T')[0],
      to: dateRange.to.toISOString().split('T')[0],
    } : undefined;

    const currentFilters = {
      ...filters,
      priceRange: priceFilters,
      dateRange: dateRangeFilter,
    };
    
    return onFiltersPreview(currentFilters);
  }, [filters, priceRange, dateRange, onFiltersPreview, resultsCount]);

  // Format the count display (10+ for many results)
  const formatCount = (count: number) => {
    if (count >= 10) return '10+';
    return count.toString();
  };

  const ToggleButton = ({ label, value, filterKey, icon: Icon }: { label: string; value: string; filterKey: string; icon?: React.ElementType }) => {
    const isSelected = filters[filterKey]?.includes(value);
    return (
      <button
        onClick={() => updateFilter(filterKey, value)}
        className={cn(
          "flex flex-col items-center justify-center p-4 rounded-xl border-2 min-w-[100px]",
          "transition-all duration-200 ease-out transform",
          isSelected 
            ? 'border-primary bg-primary/10 text-primary scale-[1.02] shadow-md' 
            : 'border-border hover:border-muted-foreground/50 text-foreground hover:scale-[1.01]'
        )}
      >
        {Icon && <Icon className={cn("w-6 h-6 mb-2 transition-transform duration-200", isSelected && "scale-110")} />}
        <span className="text-sm font-medium">{label}</span>
      </button>
    );
  };

  const ChipButton = ({ label, value, filterKey }: { label: string; value: string; filterKey: string }) => {
    const isSelected = filters[filterKey]?.includes(value);
    return (
      <button
        onClick={() => updateFilter(filterKey, value)}
        className={cn(
          "px-4 py-2 rounded-full border text-sm font-medium",
          "transition-all duration-200 ease-out transform",
          isSelected 
            ? 'border-primary bg-primary text-primary-foreground scale-105 shadow-xs' 
            : 'border-border hover:border-muted-foreground/50 text-foreground hover:bg-muted/50'
        )}
      >
        {label}
      </button>
    );
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2 rounded-full px-4 border-border transition-all duration-200 hover:scale-[1.02]">
          <SlidersHorizontal className="w-4 h-4" />
          <span>Filtros{activeFiltersCount > 0 ? ` (${activeFiltersCount})` : ''}</span>
          {activeFiltersCount > 0 && (
            <span className="ml-1 inline-flex items-center justify-center h-5 w-5 rounded-full bg-primary text-background text-xs font-bold animate-scale-in">
              {activeFiltersCount}
            </span>
          )}
        </Button>
      </DialogTrigger>
      <DialogContent className="theme-light bg-background max-w-2xl max-h-[85vh] flex flex-col data-[state=open]:animate-enter data-[state=closed]:animate-exit">
        <DialogHeader className="border-b border-border pb-4 shrink-0">
          <DialogTitle className="text-center text-lg font-semibold">Filtros</DialogTitle>
        </DialogHeader>

        <div className="space-y-8 py-4 overflow-y-auto flex-1 pb-20">
          {/* Date Availability Filter */}
          <div className="animate-fade-in" style={{ animationDelay: '0ms' }}>
            <h3 className="text-lg font-semibold mb-2">Disponibilidad</h3>
            <p className="text-muted-foreground text-sm mb-4">Selecciona las fechas en las que necesitas el espectacular</p>
            
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    "w-full justify-start text-left font-normal h-12 transition-all duration-200",
                    !dateRange && "text-muted-foreground",
                    dateRange && "border-primary bg-primary/5"
                  )}
                >
                  <CalendarIcon className="mr-3 h-5 w-5" />
                  {dateRange?.from ? (
                    dateRange.to ? (
                      <span>
                        {format(dateRange.from, "d MMM yyyy", { locale: es })} - {format(dateRange.to, "d MMM yyyy", { locale: es })}
                      </span>
                    ) : (
                      format(dateRange.from, "d MMM yyyy", { locale: es })
                    )
                  ) : (
                    <span>Seleccionar fechas</span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  initialFocus
                  mode="range"
                  {...(dateRange?.from ? { defaultMonth: dateRange.from } : {})}
                  selected={dateRange}
                  onSelect={setDateRange}
                  numberOfMonths={2}
                  disabled={(date) => date < new Date()}
                  className="pointer-events-auto"
                />
              </PopoverContent>
            </Popover>
            
            {dateRange?.from && (
              <Button 
                variant="ghost" 
                size="sm" 
                className="mt-2 text-muted-foreground hover:text-foreground"
                onClick={() => setDateRange(undefined)}
              >
                Limpiar fechas
              </Button>
            )}
          </div>

          {/* Quick Filters - Recommended */}
          <div className="animate-fade-in" style={{ animationDelay: '50ms' }}>
            <h3 className="text-lg font-semibold mb-4">Recomendados para ti</h3>
            <div className="flex flex-wrap gap-3">
              <ToggleButton 
                label="Disponible" 
                value="available" 
                filterKey="availability" 
                icon={Zap} 
              />
              <ToggleButton 
                label="Alto tráfico" 
                value="high" 
                filterKey="traffic" 
                icon={LayoutGrid} 
              />
              <ToggleButton 
                label="Iluminado" 
                value="led" 
                filterKey="illumination" 
                icon={Sun} 
              />
              <ToggleButton 
                label="Digital" 
                value="digital" 
                filterKey="billboardType" 
                icon={Monitor} 
              />
            </div>
          </div>

          {/* Billboard Type */}
          <div className="border-t border-border pt-6 animate-fade-in" style={{ animationDelay: '100ms' }}>
            <h3 className="text-lg font-semibold mb-4">Tipo</h3>
            <div className="flex flex-wrap gap-2">
              {[
                { label: 'Espectacular', value: 'espectacular' },
                { label: 'Pantalla Digital', value: 'pantalla_digital' },
                { label: 'Mural', value: 'mural' },
                { label: 'Mupi', value: 'mupi' },
                { label: 'Valla', value: 'valla' },
                { label: 'Puente Peatonal', value: 'puente_peatonal' },
                { label: 'Parabús', value: 'parabus' },
                { label: 'Totem', value: 'totem' },
              ].map((option) => (
                <ChipButton 
                  key={option.value} 
                  label={option.label} 
                  value={option.value} 
                  filterKey="billboardType" 
                />
              ))}
            </div>
          </div>

          {/* Price Range */}
          <div className="border-t border-border pt-6 animate-fade-in" style={{ animationDelay: '150ms' }}>
            <h3 className="text-lg font-semibold mb-2">Rango de precio</h3>
            <p className="text-muted-foreground text-sm mb-6">Precio mensual de renta</p>
            
            {/* Price Histogram Placeholder */}
            <div className="h-16 mb-4 flex items-end gap-0.5">
              {Array.from({ length: 40 }).map((_, i) => {
                const height = Math.random() * 100;
                const inRange = (i / 40) * 200000 >= priceRange[0] && (i / 40) * 200000 <= priceRange[1];
                return (
                  <div
                    key={i}
                    className={cn(
                      "flex-1 rounded-t transition-all duration-300",
                      inRange ? 'bg-primary' : 'bg-muted'
                    )}
                    style={{ height: `${Math.max(height, 10)}%` }}
                  />
                );
              })}
            </div>

            <Slider
              value={priceRange}
              onValueChange={(value) => setPriceRange(value as [number, number])}
              min={0}
              max={200000}
              step={1000}
              className="mb-4"
            />
            
            <div className="flex justify-between gap-4">
              <div className="flex-1">
                <label className="text-xs text-muted-foreground">Mínimo</label>
                <input
                  type="number"
                  value={priceRange[0]}
                  onChange={(e) => {
                    const value = Math.min(Number(e.target.value), priceRange[1]);
                    setPriceRange([value, priceRange[1]]);
                  }}
                  className="w-full border border-border rounded-lg px-3 py-2 mt-1 bg-background text-foreground focus:ring-2 focus:ring-primary focus:border-primary outline-hidden"
                  min={0}
                  max={priceRange[1]}
                />
              </div>
              <div className="flex-1">
                <label className="text-xs text-muted-foreground">Máximo</label>
                <input
                  type="number"
                  value={priceRange[1]}
                  onChange={(e) => {
                    const value = Math.max(Number(e.target.value), priceRange[0]);
                    setPriceRange([priceRange[0], value]);
                  }}
                  className="w-full border border-border rounded-lg px-3 py-2 mt-1 bg-background text-foreground focus:ring-2 focus:ring-primary focus:border-primary outline-hidden"
                  min={priceRange[0]}
                  max={200000}
                />
              </div>
            </div>
          </div>

          {/* Traffic */}
          <div className="border-t border-border pt-6 animate-fade-in" style={{ animationDelay: '200ms' }}>
            <h3 className="text-lg font-semibold mb-4">Nivel de tráfico</h3>
            <div className="flex flex-wrap gap-2">
              <ChipButton label="Alto (+30,000/día)" value="high" filterKey="traffic" />
              <ChipButton label="Medio (15,000-30,000)" value="medium" filterKey="traffic" />
              <ChipButton label="Bajo (-15,000)" value="low" filterKey="traffic" />
            </div>
          </div>

          {/* Size */}
          <div className="border-t border-border pt-6 animate-fade-in" style={{ animationDelay: '250ms' }}>
            <h3 className="text-lg font-semibold mb-4">Tamaño</h3>
            <div className="flex flex-wrap gap-2">
              <ChipButton label="Pequeño (-20m²)" value="small" filterKey="size" />
              <ChipButton label="Mediano (20-50m²)" value="medium" filterKey="size" />
              <ChipButton label="Grande (+50m²)" value="large" filterKey="size" />
            </div>
          </div>

          {/* Illumination */}
          <div className="border-t border-border pt-6 animate-fade-in" style={{ animationDelay: '300ms' }}>
            <h3 className="text-lg font-semibold mb-4">Iluminación</h3>
            <div className="flex flex-wrap gap-2">
              <ChipButton label="LED" value="led" filterKey="illumination" />
              <ChipButton label="Tradicional" value="traditional" filterKey="illumination" />
              <ChipButton label="Sin iluminación" value="none" filterKey="illumination" />
            </div>
          </div>

          {/* Sort */}
          <div className="border-t border-border pt-6 animate-fade-in" style={{ animationDelay: '350ms' }}>
            <h3 className="text-lg font-semibold mb-4">Ordenar por</h3>
            <div className="flex flex-wrap gap-2">
              <ChipButton label="Precio: Menor a Mayor" value="price_asc" filterKey="order" />
              <ChipButton label="Precio: Mayor a Menor" value="price_desc" filterKey="order" />
              <ChipButton label="Más visitas" value="views_desc" filterKey="order" />
            </div>
          </div>
        </div>

        {/* Footer - Fixed at bottom */}
        <div className="flex items-center justify-between pt-4 border-t border-border bg-background shrink-0 -mx-6 px-6 -mb-6 pb-6 mt-auto">
          <Button 
            variant="ghost" 
            onClick={clearFilters}
            className="text-foreground underline underline-offset-4 transition-all duration-200 hover:scale-105"
          >
            Limpiar todo
          </Button>
          <Button 
            onClick={applyFilters} 
            className="px-8 transition-all duration-200 hover:scale-105 hover:shadow-md"
          >
            Mostrar {previewCount >= 10 ? '10+' : previewCount} resultado{previewCount !== 1 ? 's' : ''}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default FiltersDialog;
