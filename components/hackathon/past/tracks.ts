/** The nine problems of The Next Decade: Healthcare (2026), by track. */
export const HEALTHCARE_TRACKS = [
  {
    name: "Traditional & Integrative Healthcare",
    problems: [
      {
        num: "P1",
        title: "The Last-Mile Chronic Disease Gap",
        brief:
          "How might we design a low-cost, community-deployable screening tool that enables rural communities to detect chronic disease risk, without requiring hospital infrastructure?",
      },
      {
        num: "P2",
        title: "The Traditional Medicine Data Desert",
        brief:
          "How might we create a bridge that digitizes traditional medicine outcomes and makes them interoperable with modern health records, enabling integrated, evidence-based care?",
      },
      {
        num: "P3",
        title: "Preventive Intervention at Scale",
        brief:
          "How might we build a predictive health risk platform that identifies high-risk individuals early and triggers personalized preventive action, before symptoms appear?",
      },
    ],
  },
  {
    name: "Mental Health",
    problems: [
      {
        num: "P4",
        title: "The Stigma Wall",
        brief:
          "How might we design a destigmatized early mental health detection and support system that meets young people where they are, without labeling or exposing them?",
      },
      {
        num: "P5",
        title: "Connected But Alone",
        brief:
          "How might we design an intervention that addresses root-cause social isolation, not just surface-level connection, for teenagers and young adults?",
      },
      {
        num: "P6",
        title: "Mental Healthcare in the Last Mile",
        brief:
          "How might we build a scalable, culturally appropriate mental wellness support system for underserved communities where professional help is inaccessible?",
      },
    ],
  },
  {
    name: "Community, Public & Environmental Health",
    problems: [
      {
        num: "P7",
        title: "Data Rich, Action Poor",
        brief:
          "How might we turn real-time environmental health data into actionable community behavior change, at the neighborhood level, not just on a dashboard?",
      },
      {
        num: "P8",
        title: "The Food Safety Blind Spot",
        brief:
          "How might we design a community-powered food safety monitoring and early warning system that works without requiring top-down government enforcement?",
      },
      {
        num: "P9",
        title: "PM2.5 vs. Our Children",
        brief:
          "How might we build a predictive PM2.5 alert and response system that triggers preemptive protective actions for schools and children, before dangerous exposure occurs?",
      },
    ],
  },
] as const;
