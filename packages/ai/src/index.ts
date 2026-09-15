// AI Gateway — provider-agnostic interface
// Exposes: generate(), stream(), embed(), moderate(), safetyCheck()

export interface AIProvider {
  generate(prompt: string): Promise<string>;
  stream(prompt: string): AsyncGenerator<string>;
  embed(text: string): Promise<number[]>;
}
