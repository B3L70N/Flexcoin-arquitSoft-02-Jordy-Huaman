export interface ChatGenerationPort {
  answer(input: {
    question: string;
    approvedContext: Readonly<Record<string, string>>;
  }): Promise<{ text: string; modelVersion: string }>;
}

export interface RiskAssessmentPort {
  assess(input: Readonly<Record<string, string | number | boolean>>): Promise<{
    level: "LOW" | "REVIEW";
    reasonCodes: string[];
    explanation: string;
    modelVersion: string;
  }>;
}

export interface AiAdapter extends ChatGenerationPort, RiskAssessmentPort {}
