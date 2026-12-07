// Curated skill lexicon. Hand-written, readable, no model involved.
// - aliases: strings searched in the CV (case-insensitive, word-boundary)
// - sectors: sector ids the skill points to (INFERRED interest, weighted lower than stated interest)
// - relatesTo: company-keyword stems this skill is *related* to (not identical).
//   A "related" match is shown to the user as an inference, never as a fact.

export const SECTORS = {
  'ai-ml': 'AI / ML',
  'dev-tools': 'Developer tools',
  fintech: 'Fintech',
  'iot-embedded': 'IoT / Embedded',
  'deep-tech': 'Deep-tech',
  'b2b-saas': 'B2B software',
  'infra-cloud': 'Infra / Cloud',
  cybersecurity: 'Cybersecurity',
  'computer-vision': 'Computer vision',
  'voice-ai': 'Voice AI',
  'legal-tech': 'Legal tech',
  climate: 'Climate',
  health: 'Health',
  consumer: 'Consumer',
};

export const LEXICON = [
  { name: 'ESP32', aliases: ['esp32', 'esp-32'], sectors: ['iot-embedded'], relatesTo: ['embedded', 'iot', 'firmware', 'sensors', 'edge ai', 'wearables'] },
  { name: 'Raspberry Pi', aliases: ['raspberry pi', 'rpi'], sectors: ['iot-embedded'], relatesTo: ['embedded', 'iot', 'edge ai', 'sensors'] },
  { name: 'Arduino', aliases: ['arduino'], sectors: ['iot-embedded'], relatesTo: ['embedded', 'iot', 'sensors'] },
  { name: 'Embedded C/C++', aliases: ['embedded c', 'embedded systems', 'embedded system', 'firmware', 'rtos', 'freertos'], sectors: ['iot-embedded'], relatesTo: ['embedded', 'firmware', 'system software'] },
  { name: 'IoT', aliases: ['iot', 'internet of things'], sectors: ['iot-embedded'], relatesTo: ['iot', 'sensors', 'wearables'] },
  { name: 'Bluetooth / BLE', aliases: ['bluetooth', 'ble', 'bluetooth mesh'], sectors: ['iot-embedded'], relatesTo: ['iot', 'wearables', 'embedded'] },
  { name: 'MQTT', aliases: ['mqtt'], sectors: ['iot-embedded'], relatesTo: ['iot'] },
  { name: 'FPGA / Verilog', aliases: ['fpga', 'verilog', 'vhdl'], sectors: ['iot-embedded', 'deep-tech'], relatesTo: ['fpga', 'embedded', 'semiconductors'] },
  { name: 'Edge AI', aliases: ['edge ai', 'tinyml', 'edge computing'], sectors: ['ai-ml', 'iot-embedded'], relatesTo: ['edge ai', 'embedded', 'iot'] },
  { name: 'Signal processing', aliases: ['signal processing', 'dsp'], sectors: ['deep-tech', 'ai-ml'], relatesTo: ['speech', 'sensors', 'semiconductors'] },
  { name: 'Python', aliases: ['python'], sectors: [], relatesTo: [] },
  { name: 'JavaScript / TypeScript', aliases: ['javascript', 'typescript', 'node.js', 'nodejs'], sectors: [], relatesTo: ['api', 'developer platform'] },
  { name: 'React', aliases: ['react', 'react.js', 'next.js', 'nextjs'], sectors: [], relatesTo: [] },
  { name: 'C / C++', aliases: ['c++', 'c/c++'], sectors: [], relatesTo: ['embedded', 'system software'] },
  { name: 'FastAPI / Flask', aliases: ['fastapi', 'flask', 'django'], sectors: ['dev-tools'], relatesTo: ['api'] },
  { name: 'REST APIs', aliases: ['rest api', 'rest apis', 'restful', 'api design'], sectors: ['dev-tools'], relatesTo: ['api', 'integration'] },
  { name: 'Machine learning', aliases: ['machine learning', 'ml', 'scikit-learn', 'sklearn', 'xgboost'], sectors: ['ai-ml'], relatesTo: ['models', 'agents', 'llm', 'analytics'] },
  { name: 'Deep learning', aliases: ['deep learning', 'tensorflow', 'pytorch', 'keras', 'cnn', 'neural network'], sectors: ['ai-ml'], relatesTo: ['models', 'computer vision', 'coding models'] },
  { name: 'Computer vision', aliases: ['computer vision', 'opencv', 'yolo', 'image processing', 'object detection'], sectors: ['ai-ml', 'computer-vision'], relatesTo: ['computer vision', 'inspection', 'defect detection'] },
  { name: 'NLP / LLMs', aliases: ['nlp', 'llm', 'llms', 'rag', 'langchain', 'transformers', 'prompt engineering'], sectors: ['ai-ml'], relatesTo: ['llm', 'agents', 'nlp', 'speech', 'agentic'] },
  { name: 'Speech / voice', aliases: ['speech recognition', 'asr', 'text-to-speech', 'voice'], sectors: ['ai-ml', 'voice-ai'], relatesTo: ['speech', 'voice ai', 'speech transcription'] },
  { name: 'Data analysis', aliases: ['pandas', 'numpy', 'data analysis', 'data analytics'], sectors: ['ai-ml'], relatesTo: ['analytics', 'financial analysis'] },
  { name: 'SQL / Postgres', aliases: ['sql', 'postgresql', 'postgres', 'mysql', 'sqlite'], sectors: [], relatesTo: [] },
  { name: 'MongoDB / Firebase', aliases: ['mongodb', 'firebase', 'firestore'], sectors: [], relatesTo: [] },
  { name: 'Docker', aliases: ['docker', 'kubernetes', 'ci/cd'], sectors: ['infra-cloud', 'dev-tools'], relatesTo: ['deployment', 'orchestration', 'mlops'] },
  { name: 'Linux', aliases: ['linux'], sectors: [], relatesTo: ['system software'] },
  { name: 'Git / GitHub', aliases: ['git', 'github'], sectors: [], relatesTo: [] },
  { name: 'Payments / UPI', aliases: ['upi', 'payments', 'payment gateway', 'razorpay', 'paytm', 'fintech'], sectors: ['fintech'], relatesTo: ['payments', 'billing', 'merchant of record', 'compliance'] },
  { name: 'Fraud / risk', aliases: ['fraud detection', 'anomaly detection', 'risk scoring'], sectors: ['fintech', 'cybersecurity'], relatesTo: ['fraud', 'risk', 'cyber risk'] },
  { name: 'Security', aliases: ['cybersecurity', 'security', 'cryptography', 'encryption'], sectors: ['cybersecurity'], relatesTo: ['security', 'cyber risk', 'compliance'] },
];

// Words in an "Interests" line that map to a sector the user *stated*.
export const INTEREST_WORDS = [
  [/\b(ai|ml|machine learning|artificial intelligence|llm)\b/i, 'ai-ml'],
  [/\b(developer tools?|dev tools?|devtools?|sdk)\b/i, 'dev-tools'],
  [/\b(fintech|payments?|upi|banking|finance)\b/i, 'fintech'],
  [/\b(iot|embedded|hardware|robotics|edge)\b/i, 'iot-embedded'],
  [/\b(deep[- ]?tech)\b/i, 'deep-tech'],
  [/\b(b2b|saas|enterprise software)\b/i, 'b2b-saas'],
  [/\b(cyber ?security|infosec)\b/i, 'cybersecurity'],
  [/\b(computer vision)\b/i, 'computer-vision'],
  [/\b(infra|cloud|devops)\b/i, 'infra-cloud'],
];

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const termRegex = (alias) => new RegExp(`(?<![\\w])${esc(alias)}(?![\\w])`, 'i');
