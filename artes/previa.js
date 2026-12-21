(() => {
  const botao = id => document.getElementById(id);
  const figuras = Array.from(document.querySelectorAll('.mgl'));
  const tempos = new WeakMap();
  const modais = document.querySelectorAll('[data-modo]');
  const geleia = document.querySelector('.geleia');
  let ocultada = false;
  let pausa = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function atualizarPausa() {
    document.body.classList.toggle('parado', pausa);
    botao('pausa').title = pausa ? 'Retomar animações' : 'Pausar animações';
    botao('pausa').setAttribute('aria-label', botao('pausa').title);
    for (const figura of figuras) figura.toggleAttribute('data-pausa', pausa);
  }
  function animar(figura, gesto) {
    if (geleia.contains(figura) && ocultada) return;
    if (pausa) { pausa=false; atualizarPausa(); }
    clearTimeout(tempos.get(figura));
    figura.removeAttribute('data-movimento');
    figura.getBoundingClientRect();
    figura.dataset.movimento = gesto;
    function limpar(){
      if(pausa) {tempos.set(figura,setTimeout(limpar,160));return;}
      const alvo=figura.querySelector('.personagem');
      if(alvo.getAnimations().some(a=>a.playState==='running')){
        tempos.set(figura,setTimeout(limpar,48));return;
      }
      figura.removeAttribute('data-movimento');
    }
    tempos.set(figura,setTimeout(limpar,870));
  }
  function virar(ocultar, animado=true){
    ocultada=ocultar;
    geleia.classList.toggle('oculta',ocultar);
    const cartao=geleia.querySelector('.cartao');
    botao('virar').textContent=ocultar?'Revelar geleia':'Virar geleia';
    if (animado && !pausa) {
      cartao.classList.remove('virando');
      void cartao.offsetHeight;
      cartao.classList.add('virando');
    }
  }
  function ajustar(painel, valor){
    const marca=painel.querySelector('output');
    const atual=Math.max(0,Math.min(6,valor));
    marca.value=atual;
    marca.classList.toggle('alterado',atual!==Number(painel.dataset.inicial));
    painel.querySelector('[data-ajuste="-1"]').disabled=atual===0;
    painel.querySelector('[data-ajuste="1"]').disabled=atual===6;
  }
  document.querySelectorAll('.atributo').forEach(painel=>{
    painel.addEventListener('click',evento=>{
      const alvo=evento.target.closest('button');
      if(alvo)ajustar(painel,Number(painel.querySelector('output').value)+Number(alvo.dataset.ajuste));
    });
  });
  modais.forEach(b=>b.addEventListener('click',()=>{
    const carta=b.dataset.modo==='carta';
    document.body.classList.toggle('com-cartas', carta);
    modais.forEach(alvo=>alvo.setAttribute('aria-pressed',alvo===b));
    if(!carta)virar(false,false);
  }));
  figuras.forEach(fig=>fig.closest('.arte').addEventListener('click',()=>animar(fig,'golpe')));
  botao('entrar').onclick=()=>figuras.forEach(fig=>animar(fig,'entrar'));
  botao('golpe').onclick=()=>figuras.forEach(fig=>animar(fig,'golpe'));
  botao('pausa').onclick=()=>{pausa=!pausa;atualizarPausa()};
  botao('virar').onclick=()=>virar(!ocultada);
  geleia.querySelector('.verso').onclick=()=>virar(false);
  botao('reset').onclick=()=>{
    document.querySelectorAll('.atributo').forEach(p=>ajustar(p, Number(p.dataset.inicial)));
    if(ocultada)virar(false);
  };
  atualizarPausa();
})();
