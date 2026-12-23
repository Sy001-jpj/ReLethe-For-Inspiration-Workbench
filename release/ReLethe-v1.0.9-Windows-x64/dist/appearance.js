// Apply the saved palette before the first paint.
const riverTheme={
 key:'relethe:appearance',
 apply(value){
  const dark=value==='dark';
  document.documentElement.dataset.theme=dark?'dark':'light';
  document.querySelector('meta[name="theme-color"]').content=dark?'#141619':'#eceff1';
 }
};
try{riverTheme.apply(localStorage.getItem(riverTheme.key))}catch{riverTheme.apply('light')}
