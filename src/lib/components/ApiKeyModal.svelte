<script lang="ts">
	import { createEventDispatcher, onDestroy } from 'svelte';
	import { fade } from 'svelte/transition';
	import { listGenerationModels } from '$lib/js/genai_config';

	export let open = false;
	export let title = 'Choose your API key & model';
	export let description =
		'Choose the text and image models for your card using your Gemini API key. Get a key from';
	export let note =
		'Image generation may require paid quota. A listed model does not guarantee available quota for your account.';
	export let primaryLabel = 'Save & Continue';
	export let value = '';
	export let model = '';
	export let imageModel = '';
	export let inputPlaceholder = 'Enter your Gemini API key';
	export let inputLabel = 'Your API Key';
	export let secondaryLabel = 'Cancel';
	export let showClear = false;
	export let currentKeyLabel = '';
	type ModelKind = 'text' | 'image';
	const categories: { kind: ModelKind; label: string; help: string }[] = [
		{ kind: 'text', label: 'Text model', help: 'Card text, paper summaries, and customized guidance.' },
		{ kind: 'image', label: 'Image model', help: 'Card illustrations using Gemini Image or Imagen.' }
	];
	let selected: Record<ModelKind, string> = { text: '', image: '' };
	let models: Awaited<ReturnType<typeof listGenerationModels>> = { text: [], image: [] };
	let loading = false;
	let error = '';
	let notice = '';
	let loadedKey = '';
	let previousOpen = false;
	let previousKey = '';
	let requestId = 0;
	let loadTimer: ReturnType<typeof setTimeout> | undefined;

	const dispatch = createEventDispatcher<{
		close: void;
		clear: void;
		save: { apiKey: string; model: string; imageModel: string };
	}>();

	// Discard results if the dialog closes or the key changes during a request.
	$: synchronize(open, value, { text: model, image: imageModel });
	$: canSave = !loading && loadedKey === value.trim() && categories.every(({ kind }) => models[kind].some(item => item.id === selected[kind]));

	function synchronize(isOpen: boolean, keyValue: string, savedModels: Record<ModelKind, string>) {
		const key = keyValue.trim();
		if (isOpen === previousOpen && key === previousKey) return;
		const opening = isOpen && !previousOpen;
		clearTimeout(loadTimer);
		loadTimer = undefined;
		previousOpen = isOpen;
		previousKey = key;
		requestId += 1;
		models = { text: [], image: [] };
		loadedKey = '';
		loading = false;
		error = '';
		notice = '';
		selected = opening ? { ...savedModels } : { text: '', image: '' };
		if (isOpen && key) {
			if (opening) void loadModels();
			else loadTimer = setTimeout(() => void loadModels(), 400);
		}
	}

	async function loadModels() {
		clearTimeout(loadTimer);
		loadTimer = undefined;
		const key = value.trim();
		if (!open || !key) return;
		const request = ++requestId;
		const preferred = { ...selected };
		loading = true;
		models = { text: [], image: [] };
		loadedKey = '';
		error = '';
		notice = '';
		try {
			const available = await listGenerationModels(key);
			if (request !== requestId || !open || value.trim() !== key) return;
			models = available;
			loadedKey = key;
			const missing: string[] = [];
			for (const { kind, label } of categories) {
				const stillAvailable = available[kind].some(item => item.id === preferred[kind]);
				selected[kind] = stillAvailable ? preferred[kind] : (available[kind][0]?.id ?? '');
				if (preferred[kind] && !stillAvailable) missing.push(label.toLowerCase());
			}
			selected = { ...selected };
			if (missing.length) notice = `These saved choices are no longer listed: ${missing.join(', ')}. The first available replacements are preselected. Review your choices before saving.`;
		} catch (cause) {
			if (request !== requestId || !open || value.trim() !== key) return;
			error = cause instanceof Error ? cause.message : 'Could not load models. Check your API key and connection, then try again.';
		} finally {
			if (request === requestId) loading = false;
		}
	}

	function confirm() {
		if (canSave) dispatch('save', { apiKey: value.trim(), model: selected.text, imageModel: selected.image });
	}

	onDestroy(() => {
		requestId += 1;
		clearTimeout(loadTimer);
	});

	function handleKeyDown(event: KeyboardEvent) {
		if (event.key === 'Escape' && open) {
			dispatch('close');
		}
	}
</script>

<svelte:window on:keydown={handleKeyDown} />

{#if open}
	<div
		class="modal-overlay"
		transition:fade={{ duration: 200 }}
		on:click={() => dispatch('close')}
		on:keydown={handleKeyDown}
		role="presentation"
		tabindex="-1"
	>
		<div
			class="modal-card"
			on:click|stopPropagation
			on:keydown={handleKeyDown}
			role="dialog"
			aria-modal="true"
			aria-labelledby="api-key-title"
			tabindex="0"
		>
			<form on:submit|preventDefault={confirm}>
				<h3 id="api-key-title" class="modal-title">{title}</h3>
				<p class="modal-copy">
					{description}
					<a href="https://aistudio.google.com/" target="_blank" rel="noopener noreferrer">
						Google AI Studio
					</a>.
				</p>
				<p class="modal-copy">{note}</p>

				{#if currentKeyLabel}
					<p class="modal-current">{currentKeyLabel}</p>
				{/if}

				<div>
					<label for="api-key-input" class="modal-label">{inputLabel}</label>
					<input
						type="password"
						id="api-key-input"
						bind:value
						class="modal-input"
						placeholder={inputPlaceholder}
						autocomplete="off"
					/>
				</div>

			<div class="mt-4">
				<div class="flex justify-end">
					<button type="button" on:click={loadModels} disabled={loading || !value.trim()}
						class="text-sm font-semibold text-gray-700 underline disabled:opacity-40">
						{loading ? 'Loading models…' : loadedKey ? 'Refresh models' : 'Load models'}
					</button>
				</div>
				{#each categories as { kind, label, help }}
					<div class="mt-3">
						<label for={`${kind}-model-select`} class="block text-sm font-medium text-gray-700">{label}</label>
						<select id={`${kind}-model-select`} bind:value={selected[kind]} disabled={loading || !models[kind].length}
							aria-describedby={`${kind}-model-help`}
							class="mt-1 block w-full px-3 py-2 bg-white border border-gray-300 rounded-md text-sm disabled:bg-gray-100">
							<option value="">{loading ? 'Loading models…' : 'Choose a model'}</option>
							{#each models[kind] as item (item.id)}
								<option value={item.id}>{item.label === item.id ? item.id : `${item.label} (${item.id})`}</option>
							{/each}
						</select>
						<p id={`${kind}-model-help`} class="mt-1 text-xs text-gray-600">{help}</p>
						{#if loadedKey && !models[kind].length}
							<p role="status" class="mt-1 text-xs text-amber-800">No supported {kind} models returned. Check your key's access or refresh the list.</p>
						{/if}
					</div>
				{/each}
				{#if error}<p role="alert" class="mt-2 text-sm text-red-700">{error}</p>{/if}
				{#if notice}<p role="status" class="mt-2 text-sm text-amber-800">{notice}</p>{/if}
			</div>
				<div class="modal-actions">
					{#if showClear}
						<button type="button" class="secondary-button" on:click={() => dispatch('clear')}>Clear</button>
					{/if}
					<button type="button" class="secondary-button" on:click={() => dispatch('close')}>
						{secondaryLabel}
					</button>
					<button type="submit" class="primary-button" disabled={!canSave}>{primaryLabel}</button>
				</div>
			</form>
		</div>
	</div>
{/if}

<style>
	.modal-overlay {
		position: fixed;
		inset: 0;
		z-index: 50;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 1rem;
		background: rgba(0, 0, 0, 0.5);
		backdrop-filter: blur(6px);
	}

	.modal-card {
		width: 100%;
		max-width: 32rem;
		max-height: 90vh;
		overflow-y: auto;
		border-radius: 0.7rem;
		background: #ffffff;
		box-shadow: 0 24px 80px rgba(15, 23, 42, 0.22);
		padding: 1.45rem;
	}

	.modal-title {
		margin: 0 0 0.5rem 0;
		font-size: 0.96rem;
		font-weight: 700;
		color: #111827;
	}

	.modal-copy,
	.modal-current {
		margin: 0 0 0.85rem 0;
		font-size: 0.8rem;
		line-height: 1.45;
		color: #4b5563;
	}

	.modal-copy a {
		color: #111827;
		text-decoration: underline;
	}

	.modal-current strong {
		color: #111827;
	}

	.modal-label {
		display: block;
		margin-bottom: 0.4rem;
		font-size: 0.8rem;
		font-weight: 600;
		color: #374151;
	}

	.modal-input {
		width: 100%;
		box-sizing: border-box;
		padding: 0.44rem 0.68rem;
		border: 1px solid #d1d5db;
		border-radius: 0.65rem;
		font-size: 0.8rem;
		background: #ffffff;
	}

	.modal-input:focus {
		outline: none;
		border-color: #6b7280;
		box-shadow: 0 0 0 3px rgba(107, 114, 128, 0.15);
	}

	.modal-actions {
		display: flex;
		justify-content: flex-end;
		gap: 0.75rem;
		margin-top: 1.15rem;
	}

	.primary-button,
	.secondary-button {
		border: none;
		border-radius: 0.6rem;
		padding: 0.48rem 0.82rem;
		font-size: 0.76rem;
		font-weight: 700;
		cursor: pointer;
	}

	.primary-button {
		background: #111827;
		color: #ffffff;
	}

	.primary-button:disabled {
		opacity: 0.4;
		cursor: not-allowed;
	}

	.primary-button:hover {
		background: #1f2937;
	}

	.secondary-button {
		background: #e5e7eb;
		color: #111827;
	}

	.secondary-button:hover {
		background: #d1d5db;
	}
</style>
