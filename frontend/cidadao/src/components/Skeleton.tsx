export function DemandaCardSkeleton() {
  return (
    <div className="w-full bg-white border border-slate-100 rounded-2xl p-4 shadow-3xs flex flex-col gap-3 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-1.5">
          <div className="h-2.5 w-14 bg-slate-200 rounded"></div>
          <div className="h-4 w-28 bg-slate-200 rounded"></div>
        </div>
        <div className="h-6 w-20 bg-slate-200 rounded-full"></div>
      </div>
      <div className="h-3.5 w-full bg-slate-200 rounded"></div>
      <div className="h-3.5 w-4/5 bg-slate-200 rounded"></div>
      <div className="flex items-center gap-2 mt-1">
        <div className="w-3.5 h-3.5 bg-slate-200 rounded-full"></div>
        <div className="h-2.5 w-24 bg-slate-200 rounded"></div>
      </div>
    </div>
  );
}

export function AvisoCardSkeleton() {
  return (
    <div className="w-full bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-2xs flex flex-col animate-pulse">
      <div className="w-full py-2.5 bg-gray-50 border-b border-gray-100 px-4 flex items-center justify-between">
        <div className="h-3 w-16 bg-slate-200 rounded"></div>
        <div className="h-3 w-20 bg-slate-200 rounded"></div>
      </div>
      <div className="h-28 bg-slate-200 w-full"></div>
      <div className="p-4 flex flex-col gap-2">
        <div className="h-4 w-3/4 bg-slate-200 rounded"></div>
        <div className="h-3 w-full bg-slate-200 rounded"></div>
        <div className="h-3 w-2/3 bg-slate-200 rounded"></div>
      </div>
    </div>
  );
}

export function DemandaDetalheSkeleton() {
  return (
    <div className="flex flex-col gap-4 animate-pulse">
      <div className="h-12 bg-slate-100 rounded-xl w-full"></div>
      <div className="h-10 bg-slate-100 rounded-xl w-full"></div>
      <div className="flex flex-col gap-2">
        <div className="h-3 w-32 bg-slate-200 rounded"></div>
        <div className="h-20 bg-slate-100 rounded-xl w-full"></div>
      </div>
      <div className="flex flex-col gap-2">
        <div className="h-3 w-28 bg-slate-200 rounded"></div>
        <div className="h-12 bg-slate-100 rounded-xl w-full"></div>
      </div>
      <div className="flex flex-col gap-2">
        <div className="h-4 w-40 bg-slate-200 rounded"></div>
        <div className="h-16 bg-slate-100 rounded-xl w-full"></div>
        <div className="h-16 bg-slate-100 rounded-xl w-full"></div>
      </div>
    </div>
  );
}
