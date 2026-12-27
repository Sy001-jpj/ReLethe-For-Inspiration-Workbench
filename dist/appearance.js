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

// Keep the browser's normal text rasterization and the user's default font size.
const riverType={
 key:'relethe:type-size',
 sizes:['compact','standard','large'],
 apply(value){
  document.documentElement.dataset.typeSize=this.sizes.includes(value)?value:'standard';
 },
 index(){return this.sizes.indexOf(document.documentElement.dataset.typeSize)}
};
try{riverType.apply(localStorage.getItem(riverType.key))}catch{riverType.apply('standard')}
