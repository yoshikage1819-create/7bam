import { GroupApiError, type GroupApi } from './groupApi';
import type {
  GroupApproval,
  GroupMember,
  GroupPost,
  GroupZine,
  GroupZinePage,
} from './groupApiMapping';

export type ZineBundle = {
  approvals: GroupApproval[];
  members: GroupMember[];
  pages: GroupZinePage[];
  posts: GroupPost[];
  zine: GroupZine;
};

export async function loadZineBundle(
  api: GroupApi,
  groupId: string,
  zineId: string,
): Promise<ZineBundle> {
  const [zines, pages, posts, members, approvals] = await Promise.all([
    api.listZines(groupId),
    api.listZinePages(zineId),
    api.listPosts(groupId),
    api.listMembers(groupId),
    api.listApprovals(zineId),
  ]);
  const zine = zines.find((candidate) => candidate.id === zineId);
  if (!zine) throw new GroupApiError('NOT_FOUND');
  return {
    approvals,
    members,
    pages: pages.slice().sort((left, right) => left.position - right.position),
    posts,
    zine,
  };
}

export function pagePhotoPaths(bundle: ZineBundle) {
  const paths: string[] = [];
  for (const page of bundle.pages) {
    const post = bundle.posts.find((candidate) => candidate.id === page.postId);
    if (post) paths.push(post.objectPath);
  }
  return paths;
}
