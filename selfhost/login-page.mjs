(function(){
  var btn=document.querySelector('.password-toggle'),inp=document.getElementById('password');
  if(!btn||!inp)return;
  btn.addEventListener('click',function(){
    var show=inp.type==='password';
    inp.type=show?'text':'password';
    btn.textContent=show?'Hide':'Show';
    btn.setAttribute('aria-label',show?'Hide password':'Show password');
    btn.setAttribute('aria-pressed',show?'true':'false');
  });
})();
