export default function Boy() {
    return (
        <svg id="boy-character" viewBox="0 0 100 150" xmlns="http://www.w3.org/2000/svg" >
            
            
            <path d="M30,40 Q50,10 70,40" stroke="var(--crayon-yellow)" stroke-width="8" fill="none" stroke-linecap="round" ></path>
            <path d="M35,35 Q50,5 65,35" stroke="var(--crayon-yellow)" stroke-width="4" fill="none" stroke-linecap="round" ></path>
            
            <circle cx="50" cy="55" r="20" fill="white" stroke="var(--graphite)" stroke-width="2" ></circle>
            <circle cx="43" cy="52" r="2" fill="var(--graphite)" ></circle>
            <circle cx="57" cy="52" r="2" fill="var(--graphite)" ></circle>
            <path d="M48,65 Q50,68 52,65" stroke="var(--graphite)" stroke-width="1.5" fill="none" ></path>
            
            <rect x="30" y="75" width="40" height="50" fill="white" stroke="var(--graphite)" stroke-width="2" ></rect>
            <path d="M30,85 H70 M30,100 H70 M30,115 H70" stroke="var(--crayon-blue)" stroke-width="4" opacity="0.4" ></path>
            <path d="M40,75 V125 M50,75 V125 M60,75 V125" stroke="var(--crayon-blue)" stroke-width="4" opacity="0.4" ></path>
            
            <path d="M35,125 V140 M65,125 V140" stroke="var(--graphite)" stroke-width="2" ></path>
            <ellipse cx="33" cy="142" rx="8" ry="5" fill="var(--crayon-yellow)" stroke="var(--graphite)" stroke-width="1" ></ellipse>
            <ellipse cx="67" cy="142" rx="8" ry="5" fill="var(--crayon-yellow)" stroke="var(--graphite)" stroke-width="1" ></ellipse>
        </svg>
    )
}