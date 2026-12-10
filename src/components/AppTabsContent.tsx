import React, { useEffect, useState } from 'react';
import {
  Flame,
  Gamepad2,
  Heart,
  MessageCircle,
  Radio,
  Search,
  Send,
  Sparkles,
  Trophy,
  Users,
  Video,
  X,
  ArrowLeft,
  Gift,
  ShoppingBag,
  Megaphone,
} from 'lucide-react';
import { CreatorAppState, CreatorTheme } from '../types/creator';
import { GENERATED_IMAGES } from '../data/defaults';
import { AdPromotionRecord } from '../firebase';
import { ResilientImage } from './ResilientImage';

export interface FeedPostItem {
  id: string;
  authorName: string;
  authorAvatar: string;
  handle: string;
  timeAgo: string;
  caption: string;
  image?: string;
  likes: number;
  liked: boolean;
  comments: { id: string; user: string; text: string }[];
}

export interface LiveStreamItem {
  id: string;
  hostName: string;
  hostAvatar: string;
  title: string;
  category: string;
  viewers: number;
  thumbnail: string;
  isOwnStream?: boolean;
}

export interface ChatMessage {
  id: string;
  sender: 'me' | 'them';
  text: string;
  time: string;
}

export interface ChatThread {
  id: string;
  name: string;
  avatar: string;
  status: string;
  unread: number;
  messages: ChatMessage[];
}

export const INITIAL_FEED_POSTS: FeedPostItem[] = [
  {
    id: 'fp_1',
    authorName: 'Maya Johnson',
    authorAvatar: GENERATED_IMAGES.avatarPortrait,
    handle: '@mayajohnson',
    timeAgo: '18m ago',
    caption: 'Golden hour walk above Oia before the sunset crowd arrives. Packed only carry-on linen for this 10-day island trip!',
    image: GENERATED_IMAGES.heroBanner,
    likes: 428,
    liked: false,
    comments: [
      { id: 'c1', user: 'Elena', text: 'Need the link for this linen set!' },
      { id: 'c2', user: 'Rohan', text: 'The lighting here looks unreal.' },
    ],
  },
  {
    id: 'fp_2',
    authorName: 'Aarav Mehta',
    authorAvatar: GENERATED_IMAGES.outfitsLookbook,
    handle: '@aaravlive',
    timeAgo: '1h ago',
    caption: 'Going live tonight at 9 PM for Acoustic Sunset Sessions + Q&A on MEEi Live. Drop song requests below.',
    image: GENERATED_IMAGES.travelDestinations,
    likes: 215,
    liked: true,
    comments: [
      { id: 'c3', user: 'Priya', text: 'Count me in for the live stream!' },
    ],
  },
  {
    id: 'fp_3',
    authorName: 'Sofia Chen',
    authorAvatar: GENERATED_IMAGES.sunglassesHat,
    handle: '@sofiastyle',
    timeAgo: '3h ago',
    caption: 'Summer capsule favorites: polarized tortoise frames and handwoven raffia tote ready for coastal weekend getaways.',
    image: GENERATED_IMAGES.cameraTote,
    likes: 364,
    liked: false,
    comments: [],
  },
];

export const INITIAL_LIVE_STREAMS: LiveStreamItem[] = [
  {
    id: 'live_1',
    hostName: 'Maya Johnson',
    hostAvatar: GENERATED_IMAGES.avatarPortrait,
    title: 'Santorini Sunset Walk & Packing Q&A',
    category: 'Travel',
    viewers: 1420,
    thumbnail: GENERATED_IMAGES.heroBanner,
  },
  {
    id: 'live_2',
    hostName: 'DJ Kabir',
    hostAvatar: GENERATED_IMAGES.sunglassesHat,
    title: 'Rooftop Lo-Fi & Chill Beats Live',
    category: 'Music',
    viewers: 985,
    thumbnail: GENERATED_IMAGES.travelDestinations,
  },
  {
    id: 'live_3',
    hostName: 'Nadia Styles',
    hostAvatar: GENERATED_IMAGES.outfitsLookbook,
    title: 'Resort Lookbook Try-On Haul',
    category: 'Lifestyle',
    viewers: 612,
    thumbnail: GENERATED_IMAGES.outfitsLookbook,
  },
  {
    id: 'live_4',
    hostName: 'Dev Patel',
    hostAvatar: GENERATED_IMAGES.cameraTote,
    title: '35mm Street Camera Gear Breakdown',
    category: 'Gaming',
    viewers: 448,
    thumbnail: GENERATED_IMAGES.cameraTote,
  },
];

export const INITIAL_CHAT_THREADS: ChatThread[] = [
  {
    id: 'im_1',
    name: 'Maya Johnson',
    avatar: GENERATED_IMAGES.avatarPortrait,
    status: 'Active now',
    unread: 2,
    messages: [
      { id: 'm1', sender: 'them', text: 'Hey! Thanks for joining the Golden VIP club.', time: '2:14 PM' },
      { id: 'm2', sender: 'them', text: 'Sending you the early access travel map link shortly!', time: '2:15 PM' },
    ],
  },
  {
    id: 'im_2',
    name: 'Aarav Mehta',
    avatar: GENERATED_IMAGES.outfitsLookbook,
    status: 'Live host',
    unread: 1,
    messages: [
      { id: 'm3', sender: 'them', text: 'Want to co-host a MEEi Live session this Friday?', time: '11:30 AM' },
    ],
  },
  {
    id: 'im_3',
    name: 'MEEi Creator Support',
    avatar: GENERATED_IMAGES.cameraTote,
    status: 'Verified support',
    unread: 0,
    messages: [
      { id: 'm4', sender: 'them', text: 'Your creator storefront and Golden VIP button are live.', time: 'Yesterday' },
    ],
  },
];

export const FeedTabView: React.FC<{
  theme: CreatorTheme;
  posts: FeedPostItem[];
  liveStreams: LiveStreamItem[];
  approvedAds?: AdPromotionRecord[];
  onBoostFeedPost?: (post: FeedPostItem) => void;
  onToggleLike: (postId: string) => void;
  onAddComment: (postId: string, text: string) => void;
  onOpenLiveStream: (stream: LiveStreamItem) => void;
  onOpenCreatePost: () => void;
  onOpenProfile: () => void;
  onShowToast: (msg: string) => void;
}> = ({
  theme,
  posts,
  liveStreams,
  approvedAds = [],
  onBoostFeedPost,
  onToggleLike,
  onAddComment,
  onOpenLiveStream,
  onOpenCreatePost,
  onOpenProfile,
  onShowToast,
}) => {
  const [feedFilter, setFeedFilter] = useState<'foryou' | 'following'>('foryou');
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({});

  return (
    <div className="flex-1 overflow-y-auto no-scrollbar pb-6">
      <div
        className="sticky top-0 z-20 px-4 pt-10 pb-3 border-b backdrop-blur-md flex items-center justify-between"
        style={{
          backgroundColor: `${theme.canvasBg}E6`,
          borderColor: theme.borderSubtle,
        }}
      >
        <div>
          <h1 className="font-serif text-xl font-bold" style={{ color: theme.textPrimary }}>
            MEEi Feed
          </h1>
          <p className="text-[11px]" style={{ color: theme.textMuted }}>
            Social Live Fun · Moments & Creators
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFeedFilter('foryou')}
            style={{
              backgroundColor: feedFilter === 'foryou' ? theme.ctaBg : theme.cardBg,
              color: feedFilter === 'foryou' ? theme.ctaText : theme.textSecondary,
              borderColor: theme.borderSubtle,
            }}
            className="px-3 py-1.5 rounded-full border text-[11px] font-semibold min-h-[34px]"
          >
            For You
          </button>
          <button
            type="button"
            onClick={() => setFeedFilter('following')}
            style={{
              backgroundColor: feedFilter === 'following' ? theme.ctaBg : theme.cardBg,
              color: feedFilter === 'following' ? theme.ctaText : theme.textSecondary,
              borderColor: theme.borderSubtle,
            }}
            className="px-3 py-1.5 rounded-full border text-[11px] font-semibold min-h-[34px]"
          >
            Following
          </button>
        </div>
      </div>

      {/* Live Now Strip */}
      <div className="px-4 pt-3.5">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: theme.accentColor }}>
            Live Now
          </span>
          <button
            type="button"
            onClick={onOpenCreatePost}
            className="text-[11px] font-semibold"
            style={{ color: theme.textSecondary }}
          >
            + New Post
          </button>
        </div>
        <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
          {liveStreams.map((stream) => (
            <button
              key={stream.id}
              type="button"
              onClick={() => onOpenLiveStream(stream)}
              className="flex flex-col items-center shrink-0 w-16 group"
            >
              <div className="relative w-14 h-14 rounded-full p-[2px] bg-gradient-to-tr from-rose-500 via-amber-400 to-fuchsia-500">
                <div className="w-full h-full rounded-full overflow-hidden border-2 border-black/40">
                  <ResilientImage
                    src={stream.hostAvatar}
                    alt={stream.hostName}
                    fallbackLabel={stream.hostName}
                    className="w-full h-full object-cover"
                  />
                </div>
                <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-[1px] rounded bg-rose-600 text-white text-[8px] font-extrabold tracking-wider">
                  LIVE
                </span>
              </div>
              <span
                className="mt-1.5 text-[10px] font-medium truncate w-full text-center"
                style={{ color: theme.textSecondary }}
              >
                {stream.hostName.split(' ')[0]}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Posts Feed */}
      <div className="px-4 mt-4 space-y-4">
        {approvedAds.map((ad) => (
          <article
            key={`ad_${ad.promoId}`}
            style={{
              backgroundColor: theme.cardBg,
              borderColor: 'rgba(245, 214, 128, 0.45)',
              borderRadius: `${theme.radius}px`,
            }}
            className="border overflow-hidden shadow-md"
          >
            <div className="p-3 flex items-center justify-between gap-2 bg-amber-500/10 border-b border-amber-400/20">
              <div className="min-w-0">
                <p className="text-xs font-bold truncate" style={{ color: theme.textPrimary }}>
                  {ad.ownerName}
                </p>
                <p className="text-[10px] font-semibold text-amber-400 truncate">
                  Promoted · {ad.countries.slice(0, 3).join(', ')} · Ages {ad.ageMin}–{ad.ageMax}
                </p>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-amber-400 text-stone-950 text-[9.5px] font-extrabold shrink-0">
                Sponsored
              </span>
            </div>
            <div className="p-3 space-y-2">
              <p className="text-xs font-bold" style={{ color: theme.textPrimary }}>
                {ad.postTitle}
              </p>
              {ad.postThumbnail && (
                <div className="h-44 w-full rounded-xl overflow-hidden bg-black/20">
                  <ResilientImage
                    src={ad.postThumbnail}
                    alt={ad.postTitle}
                    fallbackLabel={ad.postTitle}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <div className="flex items-center justify-between text-[10px]" style={{ color: theme.textMuted }}>
                <span>Est. Reach: {ad.estimatedReach.toLocaleString()}</span>
                <button
                  type="button"
                  onClick={onOpenProfile}
                  className="font-bold text-amber-300 hover:underline"
                >
                  View Creator Profile →
                </button>
              </div>
            </div>
          </article>
        ))}

        {posts.map((post) => {
          const isOpen = !!expandedComments[post.id];
          return (
            <article
              key={post.id}
              style={{
                backgroundColor: theme.cardBg,
                borderColor: theme.borderSubtle,
                borderRadius: `${theme.radius}px`,
              }}
              className="border overflow-hidden"
            >
              <div className="p-3 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={onOpenProfile}
                  className="flex items-center gap-2.5 text-left min-w-0"
                >
                  <div className="w-9 h-9 rounded-full overflow-hidden shrink-0 border border-white/15">
                    <ResilientImage
                      src={post.authorAvatar}
                      alt={post.authorName}
                      fallbackLabel={post.authorName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate" style={{ color: theme.textPrimary }}>
                      {post.authorName}
                    </p>
                    <p className="text-[10px] truncate" style={{ color: theme.textMuted }}>
                      {post.handle} · {post.timeAgo}
                    </p>
                  </div>
                </button>
              </div>

              <p className="px-3 pb-2.5 text-xs leading-relaxed" style={{ color: theme.textSecondary }}>
                {post.caption}
              </p>

              {post.image && (
                <div className="h-48 w-full overflow-hidden bg-black/20">
                  <ResilientImage
                    src={post.image}
                    alt={post.authorName}
                    fallbackLabel={post.authorName}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div
                className="px-3 py-2.5 flex items-center justify-between border-t"
                style={{ borderColor: theme.borderSubtle }}
              >
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => onToggleLike(post.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold min-h-[36px]"
                    style={{ color: post.liked ? '#fb7185' : theme.textSecondary }}
                  >
                    <Heart className={`w-4 h-4 ${post.liked ? 'fill-current' : ''}`} />
                    <span className="tabular-nums">{post.likes}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setExpandedComments((prev) => ({
                        ...prev,
                        [post.id]: !prev[post.id],
                      }))
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-semibold min-h-[36px]"
                    style={{ color: theme.textSecondary }}
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span className="tabular-nums">{post.comments.length}</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {onBoostFeedPost && (
                    <button
                      type="button"
                      onClick={() => onBoostFeedPost(post)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-300 text-[10.5px] font-bold hover:bg-amber-500/25 transition-colors"
                    >
                      <Megaphone className="w-3 h-3" />
                      <span>Boost</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onShowToast('Post link copied')}
                    className="text-[11px] font-semibold min-h-[36px] px-2"
                    style={{ color: theme.textMuted }}
                  >
                    Share
                  </button>
                </div>
              </div>

              {isOpen && (
                <div
                  className="px-3 pb-3 pt-2 border-t space-y-2"
                  style={{ borderColor: theme.borderSubtle, backgroundColor: theme.elevBg }}
                >
                  {post.comments.length === 0 ? (
                    <p className="text-[11px]" style={{ color: theme.textMuted }}>
                      No comments yet. Say hello!
                    </p>
                  ) : (
                    post.comments.map((c) => (
                      <p key={c.id} className="text-[11px]" style={{ color: theme.textSecondary }}>
                        <span className="font-bold" style={{ color: theme.textPrimary }}>
                          {c.user}:{' '}
                        </span>
                        {c.text}
                      </p>
                    ))
                  )}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const val = (commentInputs[post.id] || '').trim();
                      if (!val) return;
                      onAddComment(post.id, val);
                      setCommentInputs((prev) => ({ ...prev, [post.id]: '' }));
                    }}
                    className="flex items-center gap-1.5 pt-1"
                  >
                    <input
                      type="text"
                      value={commentInputs[post.id] || ''}
                      onChange={(e) =>
                        setCommentInputs((prev) => ({
                          ...prev,
                          [post.id]: e.target.value,
                        }))
                      }
                      placeholder="Write a comment..."
                      style={{
                        backgroundColor: theme.canvasBg,
                        borderColor: theme.borderSubtle,
                        color: theme.textPrimary,
                      }}
                      className="flex-1 min-w-0 border rounded-full px-3 py-1.5 text-xs outline-none"
                    />
                    <button
                      type="submit"
                      style={{ backgroundColor: theme.ctaBg, color: theme.ctaText }}
                      className="px-3 py-1.5 rounded-full text-[11px] font-bold"
                    >
                      Post
                    </button>
                  </form>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
};

export const SearchTabView: React.FC<{
  state: CreatorAppState;
  liveStreams: LiveStreamItem[];
  onOpenProfile: () => void;
  onOpenLiveStream: (stream: LiveStreamItem) => void;
  onAddToCart: (productId: string) => void;
}> = ({ state, liveStreams, onOpenProfile, onOpenLiveStream, onAddToCart }) => {
  const { theme, profile, products, posts } = state;
  const [queryText, setQueryText] = useState('');
  const [filter, setFilter] = useState<'all' | 'creators' | 'live' | 'shop'>('all');

  const q = queryText.trim().toLowerCase();

  const matchedStreams = liveStreams.filter(
    (s) =>
      !q ||
      s.title.toLowerCase().includes(q) ||
      s.hostName.toLowerCase().includes(q) ||
      s.category.toLowerCase().includes(q)
  );

  const matchedProducts = products.filter(
    (p) =>
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.subtitle.toLowerCase().includes(q)
  );

  const matchedStories = posts.filter(
    (p) => !q || p.title.toLowerCase().includes(q)
  );

  return (
    <div className="flex-1 overflow-y-auto no-scrollbar pb-6">
      <div
        className="sticky top-0 z-20 px-4 pt-10 pb-3 border-b backdrop-blur-md space-y-2.5"
        style={{
          backgroundColor: `${theme.canvasBg}E6`,
          borderColor: theme.borderSubtle,
        }}
      >
        <h1 className="font-serif text-xl font-bold" style={{ color: theme.textPrimary }}>
          Search MEEi
        </h1>

        <div
          className="flex items-center gap-2 rounded-full border px-3.5 py-2"
          style={{
            backgroundColor: theme.cardBg,
            borderColor: theme.borderSubtle,
          }}
        >
          <Search className="w-4 h-4 shrink-0" style={{ color: theme.textMuted }} />
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search creators, live shows, shop..."
            className="flex-1 bg-transparent text-xs outline-none"
            style={{ color: theme.textPrimary }}
          />
          {queryText && (
            <button
              type="button"
              onClick={() => setQueryText('')}
              aria-label="Clear search"
              style={{ color: theme.textMuted }}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(['all', 'creators', 'live', 'shop'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              style={{
                backgroundColor: filter === tab ? theme.ctaBg : theme.cardBg,
                color: filter === tab ? theme.ctaText : theme.textSecondary,
                borderColor: theme.borderSubtle,
              }}
              className="px-3 py-1 rounded-full border text-[11px] font-semibold capitalize whitespace-nowrap min-h-[32px]"
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      <div className="px-4 mt-4 space-y-5">
        {(filter === 'all' || filter === 'creators') && (
          <section className="space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider" style={{ color: theme.accentColor }}>
              Featured Creator
            </h2>
            <button
              type="button"
              onClick={onOpenProfile}
              style={{
                backgroundColor: theme.cardBg,
                borderColor: theme.borderSubtle,
                borderRadius: `${theme.radius}px`,
              }}
              className="w-full border p-3 flex items-center gap-3 text-left"
            >
              <div className="w-12 h-12 rounded-full overflow-hidden shrink-0 border border-white/20">
                <ResilientImage
                  src={profile.avatarUrl}
                  alt={profile.name}
                  fallbackLabel={profile.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold truncate" style={{ color: theme.textPrimary }}>
                  {profile.name}
                </p>
                <p className="text-[11px] truncate" style={{ color: theme.textMuted }}>
                  {profile.tagline}
                </p>
              </div>
              <span
                className="px-3 py-1.5 rounded-full text-[11px] font-bold shrink-0"
                style={{ backgroundColor: theme.ctaBg, color: theme.ctaText }}
              >
                View
              </span>
            </button>
          </section>
        )}

        {(filter === 'all' || filter === 'live') && matchedStreams.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider" style={{ color: theme.accentColor }}>
              Live Channels ({matchedStreams.length})
            </h2>
            <div className="space-y-2">
              {matchedStreams.map((stream) => (
                <button
                  key={stream.id}
                  type="button"
                  onClick={() => onOpenLiveStream(stream)}
                  style={{
                    backgroundColor: theme.cardBg,
                    borderColor: theme.borderSubtle,
                    borderRadius: `${theme.radius}px`,
                  }}
                  className="w-full border p-2.5 flex items-center gap-3 text-left"
                >
                  <div className="w-14 h-12 rounded-lg overflow-hidden shrink-0 relative">
                    <ResilientImage
                      src={stream.thumbnail}
                      alt={stream.title}
                      fallbackLabel={stream.title}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-1 left-1 px-1 rounded bg-rose-600 text-white text-[8px] font-bold">
                      LIVE
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold truncate" style={{ color: theme.textPrimary }}>
                      {stream.title}
                    </p>
                    <p className="text-[11px] truncate tabular-nums" style={{ color: theme.textMuted }}>
                      {stream.hostName} · {stream.viewers.toLocaleString()} watching
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {(filter === 'all' || filter === 'shop') && matchedProducts.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider" style={{ color: theme.accentColor }}>
              Shop Favorites ({matchedProducts.length})
            </h2>
            <div className="grid grid-cols-2 gap-2.5">
              {matchedProducts.map((prod) => (
                <div
                  key={prod.id}
                  style={{
                    backgroundColor: theme.cardBg,
                    borderColor: theme.borderSubtle,
                    borderRadius: `${theme.radius}px`,
                  }}
                  className="border overflow-hidden flex flex-col justify-between"
                >
                  <div className="h-24 overflow-hidden">
                    <ResilientImage
                      src={prod.image}
                      alt={prod.name}
                      fallbackLabel={prod.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate" style={{ color: theme.textPrimary }}>
                        {prod.name}
                      </p>
                      <p className="text-[11px] tabular-nums" style={{ color: theme.textMuted }}>
                        ${Number(prod.price).toFixed(2)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onAddToCart(prod.id)}
                      aria-label={`Add ${prod.name}`}
                      className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
                      style={{ backgroundColor: theme.elevBg, color: theme.textPrimary }}
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {filter === 'all' && matchedStories.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider" style={{ color: theme.accentColor }}>
              Travel Guides
            </h2>
            <div className="space-y-2">
              {matchedStories.map((story) => (
                <div
                  key={story.id}
                  style={{
                    backgroundColor: theme.cardBg,
                    borderColor: theme.borderSubtle,
                    borderRadius: `${theme.radius}px`,
                  }}
                  className="border p-2.5 flex items-center gap-3"
                >
                  <div className="w-11 h-11 rounded-lg overflow-hidden shrink-0">
                    <ResilientImage
                      src={story.image}
                      alt={story.title}
                      fallbackLabel={story.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold truncate" style={{ color: theme.textPrimary }}>
                      {story.title}
                    </p>
                    <p className="text-[11px]" style={{ color: theme.textMuted }}>
                      {story.date} · {story.readTime}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};

export const LiveTabView: React.FC<{
  theme: CreatorTheme;
  streams: LiveStreamItem[];
  activeStream: LiveStreamItem | null;
  onSelectStream: (stream: LiveStreamItem | null) => void;
  onOpenGoLive: () => void;
  onShowToast: (msg: string) => void;
}> = ({ theme, streams, activeStream, onSelectStream, onOpenGoLive, onShowToast }) => {
  const [category, setCategory] = useState('All');
  const [roomMessages, setRoomMessages] = useState<
    { id: string; user: string; text: string }[]
  >([
    { id: 'rm1', user: 'Elena', text: 'Loving the view today!' },
    { id: 'rm2', user: 'Kabir', text: 'Audio is super crisp.' },
  ]);
  const [chatText, setChatText] = useState('');
  const [giftCount, setGiftCount] = useState(0);

  if (activeStream) {
    return (
      <div className="flex-1 flex flex-col relative overflow-hidden bg-black text-white">
        <ResilientImage
          src={activeStream.thumbnail}
          alt={activeStream.title}
          fallbackLabel={activeStream.title}
          className="absolute inset-0 w-full h-full object-cover opacity-75"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/20 to-black/85" />

        {/* Live Room Top Bar */}
        <div className="relative z-10 pt-10 px-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => onSelectStream(null)}
              aria-label="Back to live list"
              className="w-9 h-9 rounded-full bg-black/60 border border-white/20 flex items-center justify-center shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="w-9 h-9 rounded-full overflow-hidden border border-white/40 shrink-0">
              <ResilientImage
                src={activeStream.hostAvatar}
                alt={activeStream.hostName}
                fallbackLabel={activeStream.hostName}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold truncate">{activeStream.hostName}</p>
              <p className="text-[10px] text-white/80 truncate">{activeStream.title}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="px-2 py-1 rounded bg-rose-600 text-[10px] font-bold">
              LIVE
            </span>
            <span className="px-2 py-1 rounded bg-black/60 text-[10px] font-semibold inline-flex items-center gap-1 tabular-nums">
              <Users className="w-3 h-3" />
              {(activeStream.viewers + giftCount).toLocaleString()}
            </span>
          </div>
        </div>

        {/* Live Chat Overlay */}
        <div className="relative z-10 mt-auto p-4 space-y-2.5">
          <div className="max-h-40 overflow-y-auto space-y-1.5">
            {roomMessages.map((m) => (
              <div
                key={m.id}
                className="inline-block max-w-[85%] rounded-2xl bg-black/55 backdrop-blur-sm px-3 py-1.5 text-xs mr-2"
              >
                <span className="font-bold text-amber-300">{m.user}: </span>
                <span className="text-white/95">{m.text}</span>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!chatText.trim()) return;
                setRoomMessages((prev) => [
                  ...prev,
                  { id: `rm_${Date.now()}`, user: 'You', text: chatText.trim() },
                ]);
                setChatText('');
              }}
              className="flex-1 flex items-center gap-1.5"
            >
              <input
                type="text"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Say something live..."
                className="flex-1 min-w-0 rounded-full bg-black/60 border border-white/25 px-3.5 py-2 text-xs text-white placeholder:text-white/60 outline-none"
              />
              <button
                type="submit"
                aria-label="Send live chat"
                className="w-9 h-9 rounded-full bg-white text-stone-950 flex items-center justify-center shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>

            <button
              type="button"
              onClick={() => {
                setGiftCount((g) => g + 1);
                onShowToast('Sent a Golden Rose gift!');
              }}
              aria-label="Send gift"
              className="w-9 h-9 rounded-full golden-shine-btn flex items-center justify-center shrink-0"
            >
              <Gift className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  const categories = ['All', 'Travel', 'Music', 'Lifestyle', 'Gaming'];
  const visibleStreams =
    category === 'All'
      ? streams
      : streams.filter((s) => s.category === category);

  return (
    <div className="flex-1 overflow-y-auto no-scrollbar pb-6">
      <div
        className="sticky top-0 z-20 px-4 pt-10 pb-3 border-b backdrop-blur-md space-y-2.5"
        style={{
          backgroundColor: `${theme.canvasBg}E6`,
          borderColor: theme.borderSubtle,
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="font-serif text-xl font-bold" style={{ color: theme.textPrimary }}>
              MEEi Live
            </h1>
            <p className="text-[11px]" style={{ color: theme.textMuted }}>
              Watch live shows & join interactive rooms
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenGoLive}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-600 text-white text-[11px] font-bold shrink-0 min-h-[36px]"
          >
            <Video className="w-3.5 h-3.5" />
            <span>Go Live</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              style={{
                backgroundColor: category === cat ? theme.ctaBg : theme.cardBg,
                color: category === cat ? theme.ctaText : theme.textSecondary,
                borderColor: theme.borderSubtle,
              }}
              className="px-3 py-1 rounded-full border text-[11px] font-semibold whitespace-nowrap min-h-[32px]"
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="px-4 mt-4 grid grid-cols-2 gap-3">
        {visibleStreams.map((stream) => (
          <button
            key={stream.id}
            type="button"
            onClick={() => onSelectStream(stream)}
            style={{
              backgroundColor: theme.cardBg,
              borderColor: theme.borderSubtle,
              borderRadius: `${theme.radius}px`,
            }}
            className="relative h-52 border overflow-hidden text-left group"
          >
            <ResilientImage
              src={stream.thumbnail}
              alt={stream.title}
              fallbackLabel={stream.title}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/25 to-black/35" />

            <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-1">
              <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[9px] font-extrabold tracking-wider">
                LIVE
              </span>
              <span className="px-2 py-0.5 rounded bg-black/65 text-white text-[9.5px] font-semibold tabular-nums">
                {stream.viewers.toLocaleString()}
              </span>
            </div>

            <div className="absolute bottom-2.5 inset-x-2.5">
              <p className="text-[11px] font-bold text-white leading-snug line-clamp-2">
                {stream.title}
              </p>
              <div className="mt-1.5 flex items-center gap-1.5">
                <div className="w-5 h-5 rounded-full overflow-hidden border border-white/50 shrink-0">
                  <ResilientImage
                    src={stream.hostAvatar}
                    alt={stream.hostName}
                    fallbackLabel={stream.hostName}
                    className="w-full h-full object-cover"
                  />
                </div>
                <span className="text-[10px] text-white/85 truncate">
                  {stream.hostName}
                </span>
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};

export const GamesTabView: React.FC<{
  theme: CreatorTheme;
  onShowToast: (msg: string) => void;
}> = ({ theme, onShowToast }) => {
  const [beans, setBeans] = useState(1250);
  const [spinning, setSpinning] = useState(false);
  const [tapScore, setTapScore] = useState(0);
  const [bestTapScore, setBestTapScore] = useState(18);
  const [tapTimeLeft, setTapTimeLeft] = useState<number | null>(null);

  useEffect(() => {
    if (tapTimeLeft === null) return;
    if (tapTimeLeft <= 0) {
      setTapTimeLeft(null);
      if (tapScore > bestTapScore) {
        setBestTapScore(tapScore);
      }
      const reward = Math.max(10, tapScore * 2);
      setBeans((b) => b + reward);
      onShowToast(`Time up! Scored ${tapScore} · Won +${reward} Beans`);
      return;
    }
    const timer = setTimeout(() => setTapTimeLeft((t) => (t !== null ? t - 1 : null)), 1000);
    return () => clearTimeout(timer);
  }, [tapTimeLeft, tapScore, bestTapScore, onShowToast]);

  const handleLuckySpin = () => {
    if (spinning) return;
    setSpinning(true);
    setTimeout(() => {
      const prizes = [25, 50, 100, 150, 250];
      const won = prizes[Math.floor(Math.random() * prizes.length)];
      setBeans((b) => b + won);
      setSpinning(false);
      onShowToast(`Lucky Spin won +${won} MEEi Beans!`);
    }, 800);
  };

  return (
    <div className="flex-1 overflow-y-auto no-scrollbar pb-6">
      <div
        className="sticky top-0 z-20 px-4 pt-10 pb-3 border-b backdrop-blur-md flex items-center justify-between"
        style={{
          backgroundColor: `${theme.canvasBg}E6`,
          borderColor: theme.borderSubtle,
        }}
      >
        <div>
          <h1 className="font-serif text-xl font-bold" style={{ color: theme.textPrimary }}>
            MEEi Games
          </h1>
          <p className="text-[11px]" style={{ color: theme.textMuted }}>
            Play mini-games & win creator Beans
          </p>
        </div>

        <div
          className="px-3 py-1.5 rounded-full border text-xs font-bold tabular-nums flex items-center gap-1.5"
          style={{
            backgroundColor: theme.cardBg,
            borderColor: theme.borderSubtle,
            color: theme.accentColor,
          }}
        >
          <Trophy className="w-3.5 h-3.5" />
          <span>{beans.toLocaleString()}</span>
        </div>
      </div>

      <div className="px-4 mt-4 space-y-4">
        {/* Daily Lucky Spin */}
        <div
          style={{
            backgroundColor: theme.cardBg,
            borderColor: theme.borderSubtle,
            borderRadius: `${theme.radius}px`,
          }}
          className="border p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: theme.accentColor }}>
                Instant Win
              </span>
              <h2 className="font-serif text-base font-bold" style={{ color: theme.textPrimary }}>
                Golden Spin Wheel
              </h2>
              <p className="text-[11px]" style={{ color: theme.textMuted }}>
                Spin to collect bonus MEEi Beans for live gifts.
              </p>
            </div>
            <Sparkles className={`w-7 h-7 ${spinning ? 'animate-spin' : ''}`} style={{ color: theme.accentColor }} />
          </div>

          <button
            type="button"
            disabled={spinning}
            onClick={handleLuckySpin}
            className="w-full min-h-[44px] rounded-full golden-shine-btn font-bold text-xs flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Gamepad2 className="w-4 h-4" />
            <span>{spinning ? 'Spinning...' : 'Spin & Win Beans'}</span>
          </button>
        </div>

        {/* 5-Second Tap Blitz */}
        <div
          style={{
            backgroundColor: theme.cardBg,
            borderColor: theme.borderSubtle,
            borderRadius: `${theme.radius}px`,
          }}
          className="border p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: theme.accentColor }}>
                Reflex Challenge
              </span>
              <h2 className="font-serif text-base font-bold" style={{ color: theme.textPrimary }}>
                5-Second Tap Blitz
              </h2>
            </div>
            <span className="text-xs font-bold tabular-nums" style={{ color: theme.textSecondary }}>
              Best: {bestTapScore}
            </span>
          </div>

          {tapTimeLeft !== null ? (
            <div className="space-y-2.5 text-center">
              <p className="text-xs font-semibold tabular-nums" style={{ color: theme.accentColor }}>
                {tapTimeLeft}s left · Score: {tapScore}
              </p>
              <button
                type="button"
                onClick={() => setTapScore((s) => s + 1)}
                style={{ backgroundColor: theme.ctaBg, color: theme.ctaText }}
                className="w-full min-h-[56px] rounded-2xl font-bold text-sm active:scale-95 transition-transform"
              >
                TAP FAST! ({tapScore})
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setTapScore(0);
                setTapTimeLeft(5);
              }}
              style={{
                backgroundColor: theme.elevBg,
                color: theme.textPrimary,
                borderColor: theme.borderSubtle,
              }}
              className="w-full min-h-[44px] rounded-full border font-bold text-xs flex items-center justify-center gap-2"
            >
              <Flame className="w-4 h-4" style={{ color: theme.accentColor }} />
              <span>Start 5s Challenge</span>
            </button>
          )}
        </div>

        {/* Party Rooms */}
        <section className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: theme.textSecondary }}>
            Social Party Games
          </h3>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { title: 'Creator Trivia', players: '1.2k playing', reward: '+100 Beans' },
              { title: 'Style Showdown', players: '840 playing', reward: '+75 Beans' },
              { title: 'Beat Match', players: '530 playing', reward: '+60 Beans' },
              { title: 'Word Duel', players: '390 playing', reward: '+50 Beans' },
            ].map((game) => (
              <button
                key={game.title}
                type="button"
                onClick={() => onShowToast(`Joined ${game.title} lobby`)}
                style={{
                  backgroundColor: theme.cardBg,
                  borderColor: theme.borderSubtle,
                  borderRadius: `${theme.radius}px`,
                }}
                className="border p-3 text-left space-y-1 hover:opacity-90"
              >
                <p className="text-xs font-bold" style={{ color: theme.textPrimary }}>
                  {game.title}
                </p>
                <p className="text-[10.5px]" style={{ color: theme.textMuted }}>
                  {game.players} · {game.reward}
                </p>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};

export const ImTabView: React.FC<{
  theme: CreatorTheme;
  threads: ChatThread[];
  activeThreadId: string | null;
  onSelectThread: (id: string | null) => void;
  onSendMessage: (threadId: string, text: string) => void;
}> = ({ theme, threads, activeThreadId, onSelectThread, onSendMessage }) => {
  const [msgInput, setMsgInput] = useState('');
  const activeThread = threads.find((t) => t.id === activeThreadId) || null;

  if (activeThread) {
    return (
      <div className="flex-1 flex flex-col overflow-hidden">
        <div
          className="px-4 pt-10 pb-3 border-b flex items-center gap-3 shrink-0"
          style={{
            backgroundColor: theme.cardBg,
            borderColor: theme.borderSubtle,
          }}
        >
          <button
            type="button"
            onClick={() => onSelectThread(null)}
            aria-label="Back to messages"
            className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
            style={{ backgroundColor: theme.elevBg, color: theme.textPrimary }}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="w-9 h-9 rounded-full overflow-hidden shrink-0 border border-white/15">
            <ResilientImage
              src={activeThread.avatar}
              alt={activeThread.name}
              fallbackLabel={activeThread.name}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold truncate" style={{ color: theme.textPrimary }}>
              {activeThread.name}
            </p>
            <p className="text-[10px]" style={{ color: theme.accentColor }}>
              {activeThread.status}
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5 no-scrollbar">
          {activeThread.messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${m.sender === 'me' ? 'items-end' : 'items-start'}`}
            >
              <div
                className="max-w-[80%] px-3.5 py-2 rounded-2xl text-xs leading-relaxed"
                style={{
                  backgroundColor: m.sender === 'me' ? theme.ctaBg : theme.cardBg,
                  color: m.sender === 'me' ? theme.ctaText : theme.textPrimary,
                  border: m.sender === 'me' ? 'none' : `1px solid ${theme.borderSubtle}`,
                }}
              >
                {m.text}
              </div>
              <span className="text-[9.5px] mt-1 px-1" style={{ color: theme.textMuted }}>
                {m.time}
              </span>
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!msgInput.trim()) return;
            onSendMessage(activeThread.id, msgInput.trim());
            setMsgInput('');
          }}
          className="p-3 border-t flex items-center gap-2 shrink-0"
          style={{
            backgroundColor: theme.cardBg,
            borderColor: theme.borderSubtle,
          }}
        >
          <input
            type="text"
            value={msgInput}
            onChange={(e) => setMsgInput(e.target.value)}
            placeholder={`Message ${activeThread.name}...`}
            style={{
              backgroundColor: theme.canvasBg,
              borderColor: theme.borderSubtle,
              color: theme.textPrimary,
            }}
            className="flex-1 min-w-0 border rounded-full px-3.5 py-2 text-xs outline-none"
          />
          <button
            type="submit"
            aria-label="Send message"
            style={{ backgroundColor: theme.ctaBg, color: theme.ctaText }}
            className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto no-scrollbar pb-6">
      <div
        className="sticky top-0 z-20 px-4 pt-10 pb-3 border-b backdrop-blur-md"
        style={{
          backgroundColor: `${theme.canvasBg}E6`,
          borderColor: theme.borderSubtle,
        }}
      >
        <h1 className="font-serif text-xl font-bold" style={{ color: theme.textPrimary }}>
          IM · Messages
        </h1>
        <p className="text-[11px]" style={{ color: theme.textMuted }}>
          Direct chats with creators & friends
        </p>
      </div>

      <div className="px-4 mt-3 space-y-2">
        {threads.map((thread) => {
          const lastMsg = thread.messages[thread.messages.length - 1];
          return (
            <button
              key={thread.id}
              type="button"
              onClick={() => onSelectThread(thread.id)}
              style={{
                backgroundColor: theme.cardBg,
                borderColor: theme.borderSubtle,
                borderRadius: `${theme.radius}px`,
              }}
              className="w-full border p-3 flex items-center gap-3 text-left hover:opacity-90"
            >
              <div className="w-11 h-11 rounded-full overflow-hidden shrink-0 border border-white/15">
                <ResilientImage
                  src={thread.avatar}
                  alt={thread.name}
                  fallbackLabel={thread.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold truncate" style={{ color: theme.textPrimary }}>
                    {thread.name}
                  </p>
                  <span className="text-[10px] shrink-0" style={{ color: theme.textMuted }}>
                    {lastMsg?.time || ''}
                  </span>
                </div>
                <p className="text-[11px] truncate mt-0.5" style={{ color: theme.textMuted }}>
                  {lastMsg?.text || thread.status}
                </p>
              </div>
              {thread.unread > 0 && (
                <span
                  className="min-w-[20px] h-5 px-1.5 rounded-full text-[10px] font-bold flex items-center justify-center tabular-nums shrink-0"
                  style={{ backgroundColor: theme.accentColor, color: '#0D0A08' }}
                >
                  {thread.unread}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
