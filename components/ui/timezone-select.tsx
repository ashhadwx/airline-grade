"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Globe, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TIMEZONES, TIMEZONES_BY_GROUP, type TimezoneOption } from "@/lib/timezones";

interface TimezoneSelectProps {
  value?: string;
  onValueChange: (value: string) => void;
  className?: string;
}

export function TimezoneSelect({ value, onValueChange, className }: TimezoneSelectProps) {
  const [open, setOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [position, setPosition] = React.useState<{ top: number; left: number; width: number; maxHeight: number } | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const triggerPositionRef = React.useRef<{ top: number; left: number } | null>(null);
  const lastScrollYRef = React.useRef<number>(0);
  const lastScrollXRef = React.useRef<number>(0);

  const selectedTimezone = value ? TIMEZONES.find((tz) => tz.value === value) : undefined;
  
  // If value exists but not in list, create a custom option for backward compatibility
  const displayValue = selectedTimezone
    ? selectedTimezone.label
    : value
    ? `${value} (custom)`
    : "Select timezone...";

  const filteredTimezones = React.useMemo(() => {
    if (!searchQuery.trim()) return TIMEZONES_BY_GROUP;
    const query = searchQuery.toLowerCase();
    const filtered: Record<string, TimezoneOption[]> = {};
    Object.entries(TIMEZONES_BY_GROUP).forEach(([group, timezones]) => {
      const matching = timezones.filter(
        (tz) =>
          tz.value.toLowerCase().includes(query) ||
          tz.label.toLowerCase().includes(query)
      );
      if (matching.length > 0) {
        filtered[group] = matching;
      }
    });
    return filtered;
  }, [searchQuery]);

  const handleDropdownScroll = React.useCallback((event: React.UIEvent<HTMLDivElement>) => {
    // Prevent scroll event from bubbling to window/document
    event.stopPropagation();
    // Update scroll position refs to prevent false positives
    lastScrollYRef.current = window.scrollY;
    lastScrollXRef.current = window.scrollX;
  }, []);

  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node) &&
        triggerRef.current &&
        !triggerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
        setSearchQuery("");
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        setSearchQuery("");
      }
    };

    const calculatePosition = () => {
      if (triggerRef.current) {
        const rect = triggerRef.current.getBoundingClientRect();
        const viewportHeight = window.innerHeight;
        const viewportWidth = window.innerWidth;
        
        // Store trigger position for scroll detection
        triggerPositionRef.current = {
          top: rect.top + window.scrollY,
          left: rect.left + window.scrollX,
        };
        
        // Calculate position with viewport boundaries
        let top = rect.bottom + window.scrollY + 4;
        let left = rect.left + window.scrollX;
        let width = rect.width;
        let maxHeight = 400;
        
        // Adjust if dropdown would go off screen horizontally
        if (left + width > viewportWidth) {
          left = viewportWidth - width - 8;
        }
        if (left < 8) {
          left = 8;
        }
        
        // Calculate max height based on available space
        const availableSpaceBelow = viewportHeight - rect.bottom - 8;
        const availableSpaceAbove = rect.top - 8;
        
        // If not enough space below, show above
        if (availableSpaceBelow < 200 && availableSpaceAbove > availableSpaceBelow) {
          top = rect.top + window.scrollY - 4;
          maxHeight = Math.min(400, availableSpaceAbove);
        } else {
          maxHeight = Math.min(400, availableSpaceBelow);
        }
        
        setPosition({
          top,
          left,
          width: Math.max(width, 300),
          maxHeight: Math.max(maxHeight, 200), // Minimum height
        });
      }
    };

    const handleScroll = () => {
      // Close dropdown on page scroll
      if (open) {
        const currentScrollY = window.scrollY;
        const currentScrollX = window.scrollX;
        
        // Check if page actually scrolled (not just a scroll event from dropdown)
        if (
          Math.abs(currentScrollY - lastScrollYRef.current) > 1 ||
          Math.abs(currentScrollX - lastScrollXRef.current) > 1
        ) {
          setOpen(false);
          setSearchQuery("");
        }
        
        // Update scroll position
        lastScrollYRef.current = currentScrollY;
        lastScrollXRef.current = currentScrollX;
      }
    };

    if (open) {
      // Calculate initial position
      calculatePosition();
      // Store initial scroll position
      lastScrollYRef.current = window.scrollY;
      lastScrollXRef.current = window.scrollX;
      
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleEscape);
      // Listen to scroll on window to catch page scroll events
      window.addEventListener("scroll", handleScroll, { passive: true });
      window.addEventListener("resize", () => {
        // Close on resize instead of repositioning
        if (open) {
          setOpen(false);
          setSearchQuery("");
        }
      });
      // Focus input after a small delay to ensure dropdown is rendered
      setTimeout(() => inputRef.current?.focus(), 0);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
      window.removeEventListener("scroll", handleScroll);
    };
  }, [open]);

  const backdrop = open && (
    <div
      className="fixed inset-0 z-[99]"
      onClick={() => {
        setOpen(false);
        setSearchQuery("");
      }}
      style={{ backgroundColor: 'transparent' }}
    />
  );

  const dropdownContent = open && position && (
    <div
      ref={containerRef}
      className="fixed z-[100] bg-white dark:bg-gray-950 text-gray-900 dark:text-gray-50 border border-gray-200 dark:border-gray-800 rounded-md shadow-xl overflow-hidden flex flex-col animate-in fade-in-0 zoom-in-95 duration-200"
      style={{
        top: `${position.top}px`,
        left: `${position.left}px`,
        width: `${position.width}px`,
        maxHeight: `${position.maxHeight}px`,
      }}
    >
      <div className="p-2 border-b border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-950 flex items-center gap-2">
        <Search className="h-4 w-4 text-gray-500 dark:text-gray-400 shrink-0" />
        <Input
          ref={inputRef}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search timezone..."
          className="border-0 bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 h-8 flex-1 text-gray-900 dark:text-gray-50 placeholder:text-gray-400 dark:placeholder:text-gray-500"
        />
        {searchQuery && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 w-8 p-0 shrink-0"
            onClick={() => setSearchQuery("")}
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>
      <div 
        className="overflow-y-auto max-h-[350px] bg-white dark:bg-gray-950" 
        data-timezone-dropdown
        onScroll={handleDropdownScroll}
      >
        {Object.keys(filteredTimezones).length === 0 ? (
          <div className="p-4 text-sm text-gray-500 dark:text-gray-400 text-center">
            No timezones found
          </div>
        ) : (
          Object.entries(filteredTimezones).map(([group, timezones]) => (
            <div key={group}>
              <div className="px-3 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-gray-900 sticky top-0 z-10">
                {group}
              </div>
              {timezones.map((tz) => (
                <button
                  key={tz.value}
                  type="button"
                  onClick={() => {
                    onValueChange(tz.value);
                    setOpen(false);
                    setSearchQuery("");
                  }}
                  className={cn(
                    "w-full px-3 py-2 text-left text-sm text-gray-900 dark:text-gray-50 hover:bg-gray-100 dark:hover:bg-gray-800 flex items-center gap-2 transition-colors",
                    value === tz.value && "bg-blue-50 dark:bg-blue-950 text-blue-900 dark:text-blue-50"
                  )}
                >
                  <Check
                    className={cn(
                      "h-4 w-4 shrink-0",
                      value === tz.value ? "opacity-100 text-blue-600 dark:text-blue-400" : "opacity-0"
                    )}
                  />
                  <div className="flex flex-col flex-1 min-w-0">
                    <span className="truncate">{tz.label}</span>
                    <span className="text-xs text-gray-500 dark:text-gray-400 truncate">{tz.value}</span>
                  </div>
                </button>
              ))}
            </div>
          ))
        )}
      </div>
    </div>
  );

  return (
    <>
      <div className={cn("relative w-full max-w-md", className)}>
        <Button
          ref={triggerRef}
          type="button"
          variant="outline"
          onClick={() => setOpen(!open)}
          className="w-full justify-between"
          aria-expanded={open}
          aria-haspopup="listbox"
        >
          <span className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-muted-foreground" />
            {displayValue}
          </span>
          <ChevronDown className={cn("h-4 w-4 shrink-0 opacity-50 transition-transform", open && "rotate-180")} />
        </Button>
      </div>
      {typeof window !== "undefined" && (
        <>
          {backdrop && createPortal(backdrop, document.body)}
          {dropdownContent && createPortal(dropdownContent, document.body)}
        </>
      )}
    </>
  );
}
