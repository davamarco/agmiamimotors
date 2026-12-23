/* Google Tag Manager + Meta Pixel, loaded right AFTER the page is usable.
   Their ~500 KB of script used to compete with the first paint on phones.
   dataLayer / fbq calls made before they arrive are queued, not lost.
   Only the real domain reports (keeps localhost / copies out of GA4 and Meta). */
window.AG_PROD=/(^|\.)agmotorsmiami\.com$/.test(location.hostname);
if(window.AG_PROD){
  window.dataLayer=window.dataLayer||[];
  window.dataLayer.push({'gtm.start':new Date().getTime(),event:'gtm.js'});
  !function(f){if(f.fbq)return;var n=f.fbq=function(){n.callMethod?
  n.callMethod.apply(n,arguments):n.queue.push(arguments)};
  if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[]}(window);
  fbq('init', '1617303853199188');
  fbq('track', 'PageView');
  (function(){
    var done=false,evs=['pointerdown','touchstart','keydown','scroll','mousemove'];
    function add(src){var s=document.createElement('script');s.async=true;s.src=src;document.head.appendChild(s);}
    function go(){if(done)return;done=true;evs.forEach(function(e){removeEventListener(e,go,{passive:true});});
      add('https://www.googletagmanager.com/gtm.js?id=GTM-KC24WVXK');
      add('https://connect.facebook.net/en_US/fbevents.js');}
    evs.forEach(function(e){addEventListener(e,go,{passive:true});});
    if(document.readyState==='complete')setTimeout(go,2500);
    else addEventListener('load',function(){setTimeout(go,2500);});
  })();
}
