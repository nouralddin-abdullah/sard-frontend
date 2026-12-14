import { useMutation, useQueryClient } from '@tanstack/react-query';
import Cookies from 'js-cookie';
import { BASE_URL } from '../../constants/base-url';
import { TOKEN_KEY } from '../../constants/token-key';
import { apiError } from '../../utils/api-error';

/**
 * POST /api/novels/{novelId}/entities (multipart: Name, Section, Icon, Role, ShortDescription, ImageFile): a wiki entry,
 * or a section's "_section_" placeholder row. The novel's author only. A refusal is an Error with the API's Arabic
 * message (400: NotOwner, InvalidIcon, the form's ValidationFailed) and its `code` and `status`.
 */
const createEntity = async ({ novelId, data }) => {
  const token = Cookies.get(TOKEN_KEY);

  if (!token) {
    throw new Error('يجب تسجيل الدخول أولاً');
  }

  // Check if data is FormData (has image) or regular object
  const isFormData = data instanceof FormData;

  const headers = {
    Authorization: `Bearer ${token}`,
  };

  // Only set Content-Type for JSON, let browser set it for FormData
  if (!isFormData) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${BASE_URL}/api/novels/${novelId}/entities`, {
    method: 'POST',
    headers,
    body: isFormData ? data : JSON.stringify(data),
  });

  if (!response.ok) {
    // Handle different error statuses
    if (response.status === 401) {
      throw new Error('يجب تسجيل الدخول أولاً');
    }
    if (response.status === 403) {
      throw new Error('ليس لديك صلاحية للتعديل على هذه الرواية');
    }
    // The API's own message (it used to be replaced by the fallback, whatever the API said).
    throw await apiError(response, 'فشل إنشاء الكيان');
  }

  return response.json();
};

export const useCreateEntity = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createEntity,
    onSuccess: (_, variables) => {
      // Invalidate entities list and sections
      queryClient.invalidateQueries({ queryKey: ['entities', variables.novelId] });
      queryClient.invalidateQueries({ queryKey: ['sections', variables.novelId] });
    },
  });
};
