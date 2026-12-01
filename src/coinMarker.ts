import { CurrencyInfo, formatWithCurrency } from './currency';

export interface ProfileMarkerOptions {
  id: string;
  budget: string;
  currency: CurrencyInfo;
  ownerName?: string;
  ownerPhoto?: string;
  status: 'open' | 'pending' | 'active' | 'completed';
  isOwner: boolean;
  isActiveNav: boolean;
  hasApplicant: boolean;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getInitials(name?: string): string {
  const clean = (name || '').trim();
  if (!clean) return 'G';
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

/**
 * Generates HTML for a Gig Post map marker styled as a User Profile avatar
 * with a glowing green highlight around the edges.
 */
export function generateProfileMarkerHTML(opts: ProfileMarkerOptions): string {
  const { budget, currency, ownerName, ownerPhoto, status, isOwner, isActiveNav, hasApplicant } = opts;
  const displayBudget = formatWithCurrency(budget, currency);
  const safeName = escapeHtml(ownerName || 'Gig Owner');
  const initials = escapeHtml(getInitials(ownerName));
  const safePhoto = ownerPhoto ? escapeHtml(ownerPhoto) : '';

  return `
    <div class="relative group cursor-pointer select-none transition-all duration-300 hover:scale-110 hover:-translate-y-0.5 ${
      isActiveNav ? 'scale-110 z-50' : 'z-20'
    }">
      <!-- Outer Pulsing Green Highlight Halo when navigating -->
      ${
        isActiveNav
          ? `<div class="absolute -inset-2 rounded-full bg-emerald-400/35 animate-ping pointer-events-none"></div>`
          : ''
      }

      <!-- Green Glowing Edge Ring & Profile Avatar Container -->
      <div
        class="relative w-12 h-12 rounded-full p-[3px] bg-gradient-to-tr from-emerald-500 via-green-400 to-emerald-600 shadow-[0_0_18px_rgba(16,185,129,0.85)] ring-2 ring-emerald-300/90 transition-all duration-300 group-hover:shadow-[0_0_24px_rgba(16,185,129,1)]"
      >
        <div class="w-full h-full rounded-full overflow-hidden bg-slate-800 border-2 border-white flex items-center justify-center relative">
          ${
            safePhoto
              ? `<img
                   src="${safePhoto}"
                   alt="${safeName}"
                   referrerpolicy="no-referrer"
                   class="w-full h-full object-cover"
                   onerror="this.style.display='none'; if (this.nextElementSibling) this.nextElementSibling.style.display='flex';"
                 />
                 <div style="display:none;" class="w-full h-full bg-gradient-to-br from-emerald-700 to-teal-900 text-white font-extrabold text-sm items-center justify-center">
                   ${initials}
                 </div>`
              : `<div class="w-full h-full bg-gradient-to-br from-emerald-700 to-teal-900 text-white font-extrabold text-sm flex items-center justify-center">
                   ${initials}
                 </div>`
          }
        </div>
      </div>

      <!-- Small Green Map Pin Pointer Arrow -->
      <div class="w-2.5 h-2.5 bg-emerald-500 rotate-45 mx-auto -mt-1.5 border-r border-b border-emerald-200 shadow-md"></div>

      <!-- Floating Local Currency Budget Pill -->
      <div class="absolute -bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-950/95 border border-emerald-400 text-emerald-300 font-black text-[10px] tracking-tight shadow-lg whitespace-nowrap">
        <span>${displayBudget}</span>
      </div>

      <!-- Owner Alert: Pending Applicant Notification Pulse Bead -->
      ${
        isOwner && hasApplicant && status === 'pending'
          ? `<div class="absolute -top-1.5 -right-1.5 flex items-center justify-center">
               <span class="absolute w-5 h-5 rounded-full bg-orange-500 animate-ping opacity-80"></span>
               <span class="relative flex items-center justify-center w-5 h-5 rounded-full bg-gradient-to-r from-amber-500 to-orange-600 text-white text-[10px] font-black border border-white shadow-md">
                 1
               </span>
             </div>`
          : ''
      }

      <!-- Status Indicator if In-Progress -->
      ${
        status === 'active'
          ? `<div class="absolute -top-1 -left-1 flex items-center justify-center w-4 h-4 rounded-full bg-emerald-600 text-white text-[8px] font-bold border border-white shadow-md">
               ✓
             </div>`
          : ''
      }
    </div>
  `;
}

export interface SeekerMarkerOptions {
  uid: string;
  displayName?: string;
  faceSelfie?: string;
  trade?: string;
  rate?: string;
  currency: CurrencyInfo;
}

/**
 * Generates HTML for a Seeker's glowing face selfie marker on the map.
 */
export function generateSeekerMarkerHTML(opts: SeekerMarkerOptions): string {
  const { displayName, faceSelfie, trade, rate, currency } = opts;
  const safeName = escapeHtml(displayName || 'Seeker');
  const safeTrade = escapeHtml(trade || 'Available');
  const initials = escapeHtml(getInitials(displayName));
  const safePhoto = faceSelfie ? escapeHtml(faceSelfie) : '';
  const rateText = rate ? formatWithCurrency(rate, currency) : 'Hire';

  return `
    <div class="relative group cursor-pointer select-none transition-all duration-300 hover:scale-110 hover:-translate-y-0.5 z-30">
      <!-- Radiant Pulsing Glow Aura Around Seeker's Face Selfie -->
      <div class="absolute -inset-3 rounded-full bg-cyan-400/45 blur-md animate-pulse pointer-events-none"></div>
      <div class="absolute -inset-2 rounded-full bg-cyan-300/40 animate-ping pointer-events-none"></div>

      <!-- Glowing Cyan-Blue Edge Ring & Face Selfie -->
      <div
        class="relative w-13 h-13 rounded-full p-[3px] bg-gradient-to-tr from-cyan-400 via-sky-300 to-teal-400 shadow-[0_0_24px_rgba(34,211,238,0.95),0_0_44px_rgba(14,165,233,0.75)] ring-2 ring-white transition-all duration-300"
      >
        <div class="w-full h-full rounded-full overflow-hidden bg-slate-900 border-2 border-white flex items-center justify-center relative">
          ${
            safePhoto
              ? `<img
                   src="${safePhoto}"
                   alt="${safeName}"
                   referrerpolicy="no-referrer"
                   class="w-full h-full object-cover"
                   onerror="this.style.display='none'; if (this.nextElementSibling) this.nextElementSibling.style.display='flex';"
                 />
                 <div style="display:none;" class="w-full h-full bg-gradient-to-br from-cyan-600 to-blue-800 text-white font-extrabold text-sm items-center justify-center">
                   ${initials}
                 </div>`
              : `<div class="w-full h-full bg-gradient-to-br from-cyan-600 to-blue-800 text-white font-extrabold text-sm flex items-center justify-center">
                   ${initials}
                 </div>`
          }
        </div>
      </div>

      <!-- Top-Right Hiring Ready Dot -->
      <span class="absolute -top-0.5 -right-0.5 px-1.5 py-[1px] rounded-full bg-cyan-500 text-white text-[8px] font-black tracking-wider uppercase border border-white shadow-[0_0_10px_rgba(34,211,238,0.9)]">
        HIRE
      </span>

      <!-- Pointer Arrow -->
      <div class="w-2.5 h-2.5 bg-cyan-400 rotate-45 mx-auto -mt-1.5 border-r border-b border-white shadow-md"></div>

      <!-- Floating Trade / Rate Badge -->
      <div class="absolute -bottom-3.5 left-1/2 -translate-x-1/2 flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-950/95 border border-cyan-400 text-cyan-300 font-black text-[9px] tracking-tight shadow-[0_0_12px_rgba(34,211,238,0.7)] whitespace-nowrap">
        <span>${rate ? rateText : safeTrade}</span>
      </div>
    </div>
  `;
}

export const generateRealisticBanknoteHTML = generateProfileMarkerHTML;
export const generateRealisticCoinHTML = generateProfileMarkerHTML;
