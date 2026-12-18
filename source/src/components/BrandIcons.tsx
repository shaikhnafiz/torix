import React from 'react';

export const TorixDesktopIcon: React.FC<{ className?: string }> = ({ className = 'w-10 h-10' }) => (
  <svg
    viewBox="0 0 1024 1024"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
  >
    <rect width="1024" height="1024" rx="219" fill="#0A0910" />
    <path
      d="M169 211.335C169 121.145 264.827 64.7762 343.744 109.871L507.214 205.699C388.839 262.067 338.107 374.805 338.107 504.454C338.107 634.102 400.113 741.203 535.398 803.209L343.744 913.129C264.827 958.224 169 901.855 169 811.665V211.335Z"
      fill="url(#tdi_paint0)"
    />
    <path
      d="M169 211.335C169 121.145 264.827 64.7762 343.744 109.871L873.612 414.264C952.528 459.359 952.528 572.097 873.612 617.192L659.41 741.203C721.416 684.835 755.237 605.918 755.237 515.728C755.237 369.168 636.862 262.067 484.666 262.067C332.47 262.067 208.458 363.532 169 510.091V211.335Z"
      fill="url(#tdi_paint1)"
    />
    <path
      d="M484.666 352.257C484.666 336.756 497.349 324.073 512.851 324.073H563.583C579.084 324.073 591.767 336.756 591.767 352.257V487.543H639.681C660.819 487.543 672.938 511.781 659.974 528.692L558.509 658.341C548.363 671.305 528.07 671.305 517.924 658.341L416.46 528.692C403.495 511.781 415.614 487.543 436.753 487.543H484.666V352.257Z"
      fill="url(#tdi_paint2)"
    />
    <defs>
      <linearGradient
        id="tdi_paint0"
        x1="157.726"
        y1="312.799"
        x2="524.124"
        y2="876.489"
        gradientUnits="userSpaceOnUse"
      >
        <stop stopColor="#E8732A" />
        <stop offset="0.55" stopColor="#E15D25" />
        <stop offset="1" stopColor="#971C18" />
      </linearGradient>
      <linearGradient
        id="tdi_paint1"
        x1="157.726"
        y1="59.1393"
        x2="890.522"
        y2="820.12"
        gradientUnits="userSpaceOnUse"
      >
        <stop stopColor="#FFC15C" />
        <stop offset="0.5" stopColor="#FF4D4D" />
        <stop offset="1" stopColor="#FF902E" />
      </linearGradient>
      <linearGradient
        id="tdi_paint2"
        x1="439.571"
        y1="298.707"
        x2="636.862"
        y2="665.105"
        gradientUnits="userSpaceOnUse"
      >
        <stop stopColor="#FF8254" />
        <stop offset="1" stopColor="#FF4A4A" />
      </linearGradient>
    </defs>
  </svg>
);

export const TorixLogo: React.FC<{ className?: string }> = ({ className = 'w-8 h-8' }) => (
  <svg
    viewBox="0 0 807 882"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
  >
    <path
      d="M0 123.927C0 28.67 101.21 -30.8655 184.56 16.7629L357.213 117.973C232.188 177.509 178.606 296.58 178.606 433.511C178.606 570.443 244.096 683.56 386.981 749.049L184.56 865.144C101.21 912.772 0 853.237 0 757.98V123.927Z"
      fill="url(#tl_paint0)"
    />
    <path
      d="M0 123.927C0 28.67 101.21 -30.8655 184.56 16.7629L744.194 338.255C827.543 385.883 827.543 504.954 744.194 552.582L517.959 683.56C583.448 624.025 619.169 540.675 619.169 445.418C619.169 290.626 494.145 177.509 333.399 177.509C172.653 177.509 41.6748 284.673 0 439.465V123.927Z"
      fill="url(#tl_paint1)"
    />
    <path
      d="M333.399 272.766C333.399 256.394 346.795 242.998 363.167 242.998H416.749C433.121 242.998 446.517 256.394 446.517 272.766V415.651H497.122C519.448 415.651 532.248 441.251 518.555 459.112L411.391 596.044C400.674 609.737 379.241 609.737 368.525 596.044L261.361 459.112C247.668 441.251 260.468 415.651 282.794 415.651H333.399V272.766Z"
      fill="url(#tl_paint2)"
    />
    <defs>
      <linearGradient
        id="tl_paint0"
        x1="-11.9071"
        y1="231.091"
        x2="375.074"
        y2="826.446"
        gradientUnits="userSpaceOnUse"
      >
        <stop stopColor="#E8732A" />
        <stop offset="0.55" stopColor="#E15D25" />
        <stop offset="1" stopColor="#971C18" />
      </linearGradient>
      <linearGradient
        id="tl_paint1"
        x1="-11.9071"
        y1="-36.819"
        x2="762.054"
        y2="766.91"
        gradientUnits="userSpaceOnUse"
      >
        <stop stopColor="#FFC15C" />
        <stop offset="0.5" stopColor="#FF4D4D" />
        <stop offset="1" stopColor="#FF902E" />
      </linearGradient>
      <linearGradient
        id="tl_paint2"
        x1="285.771"
        y1="216.207"
        x2="494.145"
        y2="603.188"
        gradientUnits="userSpaceOnUse"
      >
        <stop stopColor="#FF8254" />
        <stop offset="1" stopColor="#FF4A4A" />
      </linearGradient>
    </defs>
  </svg>
);

export const TorixWordmark: React.FC<{ className?: string; color?: string }> = ({
  className = 'h-6',
  color = '#1E1B18',
}) => (
  <svg
    viewBox="0 0 1875 569"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
  >
    <path
      d="M0 47.1841H467.207L430.801 150.334H291.246V562.932H169.893V150.334H0V47.1841Z"
      fill={color}
    />
    <path
      d="M643.168 180.672C764.52 180.672 849.467 262.585 849.467 374.836C849.467 487.087 764.52 569 643.168 569C521.815 569 436.869 487.087 436.869 374.836C436.869 262.585 521.815 180.672 643.168 180.672ZM643.168 277.754C582.492 277.754 546.086 317.193 546.086 374.836C546.086 432.478 582.492 471.918 643.168 471.918C703.844 471.918 740.25 432.478 740.25 374.836C740.25 317.193 703.844 277.754 643.168 277.754Z"
      fillRule="evenodd"
      clipRule="evenodd"
      fill={color}
    />
    <path
      d="M922.279 186.739H1025.43L1031.5 247.416C1055.77 201.909 1098.24 180.672 1152.85 180.672H1183.19V283.821H1140.71C1073.97 283.821 1037.56 320.227 1037.56 386.971V562.932H922.279V186.739Z"
      fill={color}
    />
    <path
      d="M1347.01 186.739H1256C1249.3 186.739 1243.86 192.172 1243.86 198.875V550.797C1243.86 557.499 1249.3 562.932 1256 562.932H1347.01C1353.71 562.932 1359.15 557.499 1359.15 550.797V198.875C1359.15 192.172 1353.71 186.739 1347.01 186.739Z"
      fill={color}
    />
    <path
      d="M1233.3 20.851C1233.3 4.68079 1250.72 -5.2701 1264.65 2.93939L1372.62 65.6301C1386.55 73.5908 1386.55 93.4926 1372.62 101.453L1264.65 164.144C1250.72 172.105 1233.3 162.154 1233.3 146.232V20.851Z"
      fill="#FB5C06"
    />
    <path
      d="M1438.03 186.739H1571.51L1656.46 311.126L1741.41 186.739H1868.83L1726.24 374.836L1874.9 562.932H1741.41L1653.43 435.512L1565.45 562.932H1431.96L1580.62 374.836L1438.03 186.739Z"
      fill={color}
    />
  </svg>
);
