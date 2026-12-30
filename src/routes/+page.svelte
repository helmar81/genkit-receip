<script lang="ts">
  import { onMount } from 'svelte';
  import { streamFlow } from 'genkit/beta/client';
  import type {
    BargainChefInput,
    PartialRecipe,
    Recipe,
  } from '../lib/server/genkit/bargainChefFlow.ts';

  // API route where your bargainChefFlow is served.
  const FLOW_URL = '/api/bargainChefFlow';
  const STORAGE_KEY = 'bargain-chef-saved-recipes';

  type SavedRecipe = Recipe & { id: string; savedAt: string };

  let craving = $state('something warm with chicken');
  let recipe = $state<PartialRecipe | null>(null);
  let isStreaming = $state(false);
  let errorMessage = $state<string | null>(null);
  let savedRecipes = $state<SavedRecipe[]>([]);
  let shareStatus = $state<string | null>(null);
  let shareTimeout: ReturnType<typeof setTimeout> | undefined;

  let isSaved = $derived.by(() => {
    if (!recipe?.title) return false;
    return savedRecipes.some(
      (item) => item.title === recipe?.title && item.description === recipe?.description,
    );
  });

  onMount(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) savedRecipes = JSON.parse(raw);
    } catch (err) {
      console.error('Failed to load saved recipes', err);
    }
  });

  function persistSavedRecipes(next: SavedRecipe[]) {
    savedRecipes = next;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch (err) {
      console.error('Failed to persist saved recipes', err);
    }
  }

  function isCompleteRecipe(value: PartialRecipe | null): value is Recipe {
    return Boolean(
      value &&
        value.title &&
        value.description &&
        typeof value.servings === 'number' &&
        value.ingredients?.length &&
        value.steps?.length,
    );
  }

  function formatRecipeText(r: PartialRecipe): string {
    const lines: string[] = [];
    if (r.title) lines.push(r.title);
    if (r.description) lines.push('', r.description);
    if (r.servings) lines.push('', `Serves: ${r.servings}`);
    if (r.ingredients?.length) {
      lines.push('', 'Ingredients:');
      for (const ing of r.ingredients) {
        lines.push(`- ${ing.quantity} ${ing.name}${ing.onSale ? ' (on sale)' : ''}`);
      }
    }
    if (r.steps?.length) {
      lines.push('', 'Steps:');
      r.steps.forEach((step, idx) => {
        lines.push(`${idx + 1}. ${step}`);
      });
    }
    return lines.join('\n');
  }

  function toggleSaveRecipe() {
    if (!isCompleteRecipe(recipe)) return;

    if (isSaved) {
      persistSavedRecipes(
        savedRecipes.filter(
          (item) => !(item.title === recipe?.title && item.description === recipe?.description),
        ),
      );
      return;
    }

    const entry: SavedRecipe = {
      ...recipe,
      id: crypto.randomUUID(),
      savedAt: new Date().toISOString(),
    };
    persistSavedRecipes([entry, ...savedRecipes]);
  }

  function removeSavedRecipe(id: string) {
    persistSavedRecipes(savedRecipes.filter((item) => item.id !== id));
  }

  function setShareFeedback(message: string) {
    shareStatus = message;
    clearTimeout(shareTimeout);
    shareTimeout = setTimeout(() => {
      shareStatus = null;
    }, 2500);
  }

  async function shareRecipe() {
    if (!recipe) return;
    const text = formatRecipeText(recipe);

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: recipe.title ?? 'Bargain Chef Recipe',
          text,
        });
        setShareFeedback('Shared!');
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
    }

    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(text);
        setShareFeedback('Copied!');
        return;
      } catch (err) {
        console.error('Failed to copy recipe', err);
      }
    }

    setShareFeedback('Copy failed');
  }

  async function generateRecipe() {
    if (!craving.trim()) return;
    recipe = null;
    errorMessage = null;
    shareStatus = null;
    isStreaming = true;
    try {
      const input: BargainChefInput = { craving };
      // streamFlow's generics are <FinalOutput, StreamChunk>.
      const result = streamFlow<Recipe, PartialRecipe>({
        url: FLOW_URL,
        input,
      });
      // result.stream is an async iterable of partial recipes.
      // Each chunk is the accumulated output so far.
      for await (const partial of result.stream) {
        recipe = partial;
      }
      // Wait for the final validated output and surface any errors.
      await result.output;
    } catch (err) {
      console.error('Failed to generate recipe', err);
      errorMessage = 'Something went wrong generating your recipe. Please try again.';
    } finally {
      isStreaming = false;
    }
  }
</script>

<div class="page">
  <main>
    <h1> Your Chef</h1>
  <p class="tagline">Tell me what you feel like eating and I'll suggest a recipe built around today's grocery deals.</p>

  <form class="prompt" onsubmit={(e) => { e.preventDefault(); generateRecipe(); }}>
    <input
      type="text"
      bind:value={craving}
      name="craving"
      placeholder="What are you in the mood for?"
      disabled={isStreaming}
    />
    <button type="submit" disabled={isStreaming}>
      {isStreaming ? 'Cooking…' : 'Suggest a recipe'}
    </button>
  </form>

  <div class="video-container">
  <!-- svelte-ignore a11y_media_has_caption -->
  <video 
    src="./chicken-curry.mp4" 
    controls 
    preload="metadata" 
    playsinline 
    
    aria-label="Chef Bea cooking a Filipino chicken curry dish">
    
  </video>
</div>

  {#if errorMessage}
    <p class="error" role="alert">{errorMessage}</p>
  {/if}

  {#if recipe}
    <article>
      <div class="article-header">
        {#if recipe.title}<h2>{recipe.title}</h2>{/if}
        {#if !isStreaming && isCompleteRecipe(recipe)}
          <div class="actions">
            <button
              type="button"
              class="action-btn"
              class:saved={isSaved}
              onclick={toggleSaveRecipe}
              aria-pressed={isSaved}
            >
              {isSaved ? 'Saved' : 'Save'}
            </button>
            <button type="button" class="action-btn" onclick={shareRecipe}>
              {shareStatus ?? 'Share'}
            </button>
          </div>
        {/if}
      </div>
      {#if recipe.description}<p class="description">{recipe.description}</p>{/if}
      {#if recipe.servings}<p class="serves"><strong>Serves:</strong> {recipe.servings}</p>{/if}

      {#if recipe.ingredients?.length}
        <h3>Ingredients</h3>
        <ul class="ingredients">
          {#each recipe.ingredients as ing}
            <li>
              {ing.quantity} {ing.name}
              {#if ing.onSale}<span class="badge">on sale</span>{/if}
            </li>
          {/each}
        </ul>
      {/if}

      {#if recipe.steps?.length}
        <h3>Steps</h3>
        <ol class="steps">
          {#each recipe.steps as step}
            <li>{step}</li>
          {/each}
        </ol>
      {/if}
    </article>
  {/if}

  {#if savedRecipes.length}
    <section class="saved-section">
      <h3>Saved recipes</h3>
      <ul class="saved-list">
        {#each savedRecipes as saved (saved.id)}
          <li>
            <button
              type="button"
              class="saved-load"
              onclick={() => {
                recipe = saved;
                errorMessage = null;
                shareStatus = null;
              }}
            >
              {saved.title}
            </button>
            <button
              type="button"
              class="saved-remove"
              aria-label={`Remove ${saved.title}`}
              onclick={() => removeSavedRecipe(saved.id)}
            >
              Remove
            </button>
          </li>
        {/each}
      </ul>
    </section>
  {/if}
  </main>

  <footer class="footer">
    <p class="technology-credit">Created with SvelteKit and deployed on Google Firebase</p>

    <nav class="footer-links" aria-label="Footer navigation">
      <a href="/privacy">Privacy Policy</a>
    </nav>

    <p class="creator-credit">
      © {new Date().getFullYear()} | Built by
      <a
        href="https://uspekhi.web.app"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Visit USPEKHI Web Development"
      >
        USPEKHI
      </a>
    </p>
  </footer>
</div>

<style>
  :global(body) {
    font-family:
      -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue',
      Arial, sans-serif;
    color: #1a1a1a;
    min-height: 100vh;
    margin: 0;
    background:
      radial-gradient(
        circle at 12% 8%,
        rgba(223, 239, 243, 0.12),
        transparent 32rem
      ),
      radial-gradient(
        circle at 90% 88%,
        rgba(217, 225, 238, 0.14),
        transparent 35rem
      ),
      linear-gradient(135deg, #aaa3c8 0%, #d5d7de 48%, #c0c6ce 100%);
  }

  .page {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
  }

  main {
    flex: 1;
    width: 100%;
    max-width: 640px;
    margin: 0 auto;
    padding: 3rem 1.5rem 2rem;
    box-sizing: border-box;
  }

  h1 {
    font-size: 2rem;
    margin: 0 0 0.25rem;
    letter-spacing: -0.01em;
  }

   video {
    width: 100%;
    height: auto;
    border-radius: 12px;
    margin-bottom: 2rem;
}
  p {
    font-size: 1rem;
    margin: 0 0 0.25rem;
    letter-spacing: -0.01em;
    color:#f1f1f1
  }

  .tagline {
    color: #555;
    margin: 0 0 2rem;
  }

  .prompt {
    display: flex;
    gap: 0.5rem;
    margin-bottom: 2.5rem;
  }

  .prompt input {
    flex: 1;
    font: inherit;
    font-size: 1rem;
    padding: 0.75rem 1rem;
    border: 1px solid #d0d0d0;
    border-radius: 8px;
    background: #fff;
    transition: border-color 120ms ease, box-shadow 120ms ease;
  }

  .prompt input:focus {
    outline: none;
    border-color: #2563eb;
    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.15);
  }

  .prompt input:disabled {
    background: #f1f1f1;
    color: #888;
  }

  .prompt button {
    font: inherit;
    font-size: 1rem;
    font-weight: 500;
    padding: 0.75rem 1.25rem;
    border: 0;
    border-radius: 8px;
    background: #1a1a1a;
    color: #fff;
    cursor: pointer;
    transition: background 120ms ease;
    white-space: nowrap;
  }

  .prompt button:hover:not(:disabled) {
    background: #2563eb;
  }

  .prompt button:disabled {
    background: #999;
    cursor: not-allowed;
  }

  .error {
    color: #b91c1c;
    background: #fef2f2;
    border: 1px solid #fecaca;
    border-radius: 8px;
    padding: 0.75rem 1rem;
    margin: 0 0 1.5rem;
    font-size: 0.95rem;
  }

  article {
    background: #fff;
    border: 1px solid #e5e5e5;
    border-radius: 12px;
    padding: 1.5rem 1.75rem;
  }

  .article-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
    margin-bottom: 0.5rem;
  }

  article h2 {
    font-size: 1.5rem;
    margin: 0;
  }

  .actions {
    display: flex;
    gap: 0.45rem;
    flex-shrink: 0;
  }

  .action-btn {
    font: inherit;
    font-size: 0.875rem;
    font-weight: 500;
    padding: 0.4rem 0.8rem;
    border: 1px solid #d4d4d4;
    border-radius: 8px;
    background: #fff;
    color: #1a1a1a;
    cursor: pointer;
    transition: border-color 120ms ease, background 120ms ease, color 120ms ease;
    white-space: nowrap;
  }

  .action-btn:hover {
    border-color: #2563eb;
    color: #2563eb;
  }

  .action-btn.saved {
    background: #e8f5e9;
    border-color: #a5d6a7;
    color: #2e7d32;
  }

  article h3,
  .saved-section h3 {
    font-size: 1rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: #666;
    margin: 1.5rem 0 0.5rem;
  }

  .saved-section {
    margin-top: 2rem;
  }

  .saved-list {
    list-style: none;
    padding: 0;
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .saved-list li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    background: #fff;
    border: 1px solid #e5e5e5;
    border-radius: 10px;
    padding: 0.6rem 0.9rem;
  }

  .saved-load {
    font: inherit;
    font-weight: 500;
    background: none;
    border: 0;
    padding: 0;
    color: #1a1a1a;
    text-align: left;
    cursor: pointer;
    flex: 1;
  }

  .saved-load:hover {
    color: #2563eb;
  }

  .saved-remove {
    font: inherit;
    font-size: 0.8rem;
    background: none;
    border: 0;
    padding: 0.2rem 0.4rem;
    color: #777;
    cursor: pointer;
  }

  .saved-remove:hover {
    color: #b91c1c;
  }

  .description {
    color: #444;
    margin: 0 0 1rem;
  }

  .serves {
    color: #555;
    margin: 0;
    font-size: 0.95rem;
  }

  .ingredients,
  .steps {
    padding-left: 1.25rem;
    line-height: 1.6;
  }

  .ingredients li {
    margin-bottom: 0.25rem;
  }

  .steps li {
    margin-bottom: 0.5rem;
  }

  .badge {
    display: inline-block;
    margin-left: 0.4rem;
    padding: 0.05rem 0.5rem;
    font-size: 0.75rem;
    font-weight: 500;
    background: #e8f5e9;
    color: #2e7d32;
    border-radius: 999px;
  }

  .footer {
    width: min(100% - 3rem, 640px);
    margin: 0 auto;
    padding: 1.5rem 0 2rem;
    border-top: 1px solid rgba(26, 26, 26, 0.12);
    color: #444;
    font-size: 0.875rem;
    text-align: center;
  }

  .footer p {
    margin: 0;
    color: inherit;
    font-size: inherit;
  }

  .footer .technology-credit {
    color: #555555;
    font-size: 0.8rem;
  }

  .footer-links {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.55rem 1rem;
    margin: 0.65rem 0;
  }

  .footer a {
    color: #1d4ed8;
    font-weight: 600;
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .footer a:hover {
    color: #1e3a8a;
  }

  .footer .creator-credit {
    font-size: 0.85rem;
  }

  @media (max-width: 480px) {
    .prompt {
      flex-direction: column;
    }
    .prompt button {
      width: 100%;
    }
    .article-header {
      flex-direction: column;
    }
    .footer {
      padding: 1.25rem 0 1.75rem;
    }
  }
</style>