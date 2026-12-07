// Deck ownership helpers. A deck can be assigned to another admin account
// (owner_user_id / owner_email); without that it belongs to its creator.
export const deckOwnerId = (deck) => deck?.owner_user_id || deck?.created_by_id;

export const deckOwnerEmail = (deck) => deck?.owner_email || deck?.created_by || null;

export const isDeckOwner = (deck, user) =>
  !!user && (deck?.owner_user_id ? deck.owner_user_id === user.id : deck?.created_by_id === user.id);