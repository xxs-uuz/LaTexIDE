import { useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { useProjectStore } from "@/hooks/useProjectStore";
import { getProjectDocument } from "@/utils/api";

export function useProjectRouteSync() {
  const params = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const routeProjectId = params.projectId;
  const project = useProjectStore((state) => state.project);
  const setProject = useProjectStore((state) => state.setProject);

  useEffect(() => {
    if (!routeProjectId || routeProjectId === project.projectId) {
      return;
    }

    let active = true;
    getProjectDocument(routeProjectId)
      .then((document) => {
        if (active) {
          setProject(document);
        }
      })
      .catch(() => {
        if (active) {
          navigate("/", { replace: true });
        }
      });

    return () => {
      active = false;
    };
  }, [navigate, project.projectId, routeProjectId, setProject]);

  return routeProjectId ?? project.projectId;
}
