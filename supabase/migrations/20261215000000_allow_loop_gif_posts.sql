-- Loop GIF posts: the photo bucket also takes GIF files, and its size limit
-- grows from 1 MiB to 3 MiB because a GIF holds several frames. The client
-- still sends photos as JPEG under 1 MB; only a post may be a GIF.
UPDATE storage.buckets
SET allowed_mime_types = ARRAY['image/jpeg', 'image/gif'],
    file_size_limit = 3145728
WHERE id = 'group-photos';
