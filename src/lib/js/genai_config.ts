export const serverURL = (import.meta.env.VITE_API_BASE_URL || 'https://136.117.14.148.nip.io').replace(/\/$/, '');

export type ModelKind = 'text' | 'image';
export type ModelOption = { id: string; label: string };
export type ModelCatalog = Record<ModelKind, ModelOption[]>;
export type ModelSettings = { apiKey: string; model: string; imageModel: string };

export async function listGenerationModels(apiKey: string): Promise<ModelCatalog> {
	const response = await fetch(`${serverURL}/models`, {
		headers: { 'x-api-key': apiKey.trim() }
	});
	const payload = await response.json();
	if (!response.ok) throw new Error(payload.detail || 'Could not load models. Check your API key and connection.');
	if (!Array.isArray(payload.text) || !Array.isArray(payload.image)) {
		throw new Error('The server returned an invalid model list. Please try again.');
	}
	return payload;
}
