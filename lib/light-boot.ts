export const KEY = "dw-light";
/** sets day or night (see lib/light.ts) before the first paint; app/layout.tsx runs it as a script */
export const LIGHT_BOOT = `(function(){var l=null;try{l=localStorage.getItem("${KEY}")}catch(e){}if(l==="auto")l=matchMedia("(prefers-color-scheme: dark)").matches?"night":"day";if(l!=="night")l="day";document.documentElement.dataset.light=l})();`;
