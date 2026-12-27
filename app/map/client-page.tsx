"use client";

import { useMemo } from "react";
import { MapEnrollmentDialog } from "@/components/map/MapEnrollmentDialog";
import { AnimatedMapPreview } from "@/components/map/AnimatedMapPreview";
import { useAuth } from "@/hooks/use-auth";
import { useMapOperations, InitialData } from "@/hooks/use-map-operations";
import { useMapTypeInfo } from "@/hooks/use-map-type-info";
import { HeroHeader } from "@/components/map/HeroHeader";
import { EmptyMapsState } from "@/components/map/EmptyMapsState";
import { MapSection } from "@/components/map/MapSection";
import { LoadMoreButton } from "@/components/map/LoadMoreButton";
import Loading from "./loading";

interface MapsClientPageProps {
  initialData: InitialData;
}

// Allowlist of published pathlabs; every other map/pathlab stays hidden for now.
// Matched as a lowercase substring of the map title.
const VISIBLE_MAP_TITLES = ["launchpad", "med seed camp"];

export function MapsClientPage({ initialData }: MapsClientPageProps) {
  const { loading: authLoading } = useAuth();
  const { groupMapsByType } = useMapTypeInfo();

  const {
    maps,
    loading,
    loadingMore,
    hasMore,
    selectedMapForEnrollment,
    selectedMapForPreview,
    loadMoreMaps,
    handleStartAdventure,
    handleCreateNewMap,
    handleEnrollmentSuccess,
    closeEnrollmentDialog,
    closePreviewDialog,
  } = useMapOperations({ initialData });

  const visibleMaps = useMemo(
    () =>
      maps.filter((map) => {
        const title = map.title.toLowerCase();
        return VISIBLE_MAP_TITLES.some((allowed) => title.includes(allowed));
      }),
    [maps]
  );

  const renderMapsSections = () => {
    const sections = groupMapsByType(visibleMaps);

    if (sections.length === 0 && !loading) {
      return <EmptyMapsState onCreateMap={handleCreateNewMap} />;
    }

    return (
      <>
        {sections.map((section) => (
          <MapSection
            key={section.type}
            type={section.type}
            maps={section.maps}
            typeInfo={section}
          />
        ))}

        <LoadMoreButton onLoadMore={loadMoreMaps} loading={loadingMore} hasMore={hasMore} />
      </>
    );
  };

  return (
    <div className="min-h-screen bg-[#080811]">
      <HeroHeader />

      {/* Maps by Category */}
      <div className="container mx-auto px-6 py-8 space-y-8">
        {(loading || authLoading) ? <Loading /> : renderMapsSections()}

        <AnimatedMapPreview
          map={selectedMapForPreview}
          isOpen={!!selectedMapForPreview}
          onClose={closePreviewDialog}
          onStartAdventure={handleStartAdventure}
        />

        {selectedMapForEnrollment && (
          <MapEnrollmentDialog
            isOpen={!!selectedMapForEnrollment}
            onOpenChange={(open) => !open && closeEnrollmentDialog()}
            map={selectedMapForEnrollment}
            onEnrollmentSuccess={handleEnrollmentSuccess}
          />
        )}
      </div>
    </div>
  );
}
