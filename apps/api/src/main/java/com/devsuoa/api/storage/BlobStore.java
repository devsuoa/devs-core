package com.devsuoa.api.storage;

import java.util.Optional;

public interface BlobStore {

    String EVENT_IMAGES = "event-images";
    String LINK_ICONS = "Links";
    /** Private bucket: bank transfer screenshots. Only the API reads it, for admins. */
    String PAYMENT_PROOFS = "event-payments";

    record Blob(byte[] bytes, String contentType) {}

    void put(String bucket, String path, byte[] bytes, String contentType);

    Optional<Blob> get(String bucket, String path);

    void delete(String bucket, String path);

    String publicUrl(String bucket, String path);

    default Optional<String> pathFromPublicUrl(String bucket, String url) {
        if (url == null) return Optional.empty();
        String prefix = publicUrl(bucket, "");
        if (!url.startsWith(prefix)) return Optional.empty();
        String path = url.substring(prefix.length());
        return path.isBlank() || path.contains("..") ? Optional.empty() : Optional.of(path);
    }
}
